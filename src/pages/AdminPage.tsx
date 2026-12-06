import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import { workflowApi } from '../api/workflow';
import type {
  AdminUser,
  BatchImportUsersResponse,
  CreateDefinitionRequest,
  DocumentTemplateType,
  DuplicatePolicy,
  ImportUserItemRequest,
  RouteRule,
  WorkflowDefinition,
  WorkflowSignaturePurpose,
  WorkflowStepKind,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmployeeSelect } from '../components/EmployeeSelect';
import { ErrorState } from '../components/ErrorState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useUserDirectory } from '../components/UserDirectoryProvider';
import { useApiData } from '../hooks/useApiData';
import {
  definitionStatusLabel,
  definitionStatusTone,
  displayUserName,
  documentTemplateLabel,
  formatDate,
  initials,
  roleLabel,
  shortId,
  stepKindLabel,
} from '../utils/format';

interface AdminData {
  users: AdminUser[];
  definitions: WorkflowDefinition[];
  routes: RouteRule[];
  warnings: string[];
}

interface StepDraft {
  name: string;
  kind: WorkflowStepKind;
  assigneeUserId: string;
  isRequired: boolean;
  signaturePurpose: WorkflowSignaturePurpose;
  dueInHours: string;
}

const roleOptions = [
  'Member',
  'Manager',
  'HR',
  'Director',
  'Lawyer',
  'Accountant',
  'Auditor',
  'Admin',
  'Owner',
];

const templateOptions: Array<{ value: DocumentTemplateType; label: string }> = [
  { value: 'VacationRequest', label: 'Заявление на отпуск' },
  { value: 'TerminationOrder', label: 'Приказ о прекращении договора' },
  { value: 'PersonalData', label: 'Персональные данные' },
];

const emptyStep = (): StepDraft => ({
  name: 'Согласование',
  kind: 0,
  assigneeUserId: '',
  isRequired: true,
  signaturePurpose: 0,
  dueInHours: '',
});

function normalizeImportRoles(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    return value.map(String).map((role) => role.trim()).filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(/[|;]/)
      .map((role) => role.trim())
      .filter(Boolean);
  }

  return null;
}

function normalizeImportUser(raw: Record<string, unknown>): ImportUserItemRequest {
  return {
    externalId: raw.externalId ? String(raw.externalId).trim() : null,
    email: String(raw.email ?? '').trim(),
    displayName: raw.displayName ? String(raw.displayName).trim() : null,
    roles: normalizeImportRoles(raw.roles),
    department: raw.department ? String(raw.department).trim() : null,
    managerExternalId: raw.managerExternalId
      ? String(raw.managerExternalId).trim()
      : null,
    phone: raw.phone ? String(raw.phone).trim() : null,
  };
}

function parseImportText(
  mode: 'csv' | 'json',
  text: string,
): ImportUserItemRequest[] {
  if (!text.trim()) {
    throw new Error('Добавьте данные для импорта.');
  }

  if (mode === 'json') {
    const parsed = JSON.parse(text) as unknown;
    const rows = Array.isArray(parsed)
      ? parsed
      : (parsed as { users?: unknown }).users;

    if (!Array.isArray(rows)) {
      throw new Error('JSON должен быть массивом или содержать поле users.');
    }

    return rows.map((row) => normalizeImportUser(row as Record<string, unknown>));
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('CSV не содержит строк.');
  }

  const first = lines[0].toLowerCase();
  if (first.includes('email')) {
    lines.shift();
  }

  return lines.map((line) => {
    const delimiter = line.includes(';') && !line.includes(',') ? ';' : ',';
    const cells = line.split(delimiter).map((cell) => cell.trim());

    return normalizeImportUser({
      email: cells[0],
      displayName: cells[1],
      roles: cells[2],
      department: cells[3],
      managerExternalId: cells[4],
      phone: cells[5],
      externalId: cells[6],
    });
  });
}

function importJobStatusLabel(status: BatchImportUsersResponse['status']) {
  switch (status) {
    case 'Queued':
      return 'В очереди';
    case 'Processing':
      return 'Обрабатывается';
    case 'Completed':
      return 'Завершён';
    case 'CompletedWithErrors':
      return 'Завершён с ошибками';
    case 'Failed':
      return 'Ошибка';
    default:
      return status;
  }
}

function importRowStatusLabel(status: string) {
  const labels: Record<string, string> = {
    Created: 'Создан',
    Updated: 'Обновлён',
    Unchanged: 'Без изменений',
    Skipped: 'Пропущен',
    Failed: 'Ошибка',
  };
  return labels[status] ?? status;
}

function importRowStatusTone(
  status: string,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (status) {
    case 'Created':
    case 'Updated':
      return 'success';
    case 'Unchanged':
      return 'active';
    case 'Skipped':
      return 'warning';
    case 'Failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

function invitationStatusLabel(status?: string | null) {
  const labels: Record<string, string> = {
    NotCreated: 'Не создано',
    NotQueued: 'Не отправлено',
    Queued: 'В очереди',
    Failed: 'Ошибка',
  };
  return status ? labels[status] ?? status : '—';
}

function DefinitionDetails({ definitionId }: { definitionId: string }) {
  const { nameOf } = useUserDirectory();
  const { data, loading, error, reload } = useApiData(
    () => workflowApi.getDefinition(definitionId),
    [definitionId],
  );

  if (loading) return <Spinner label="Загружаем шаблон" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div className="form-stack">
      <div>
        <strong>{data.name}</strong>
        <p className="muted">{data.code} · версия {data.version} · {definitionStatusLabel(data.status)}</p>
      </div>
      {data.description && <p>{data.description}</p>}
      <ol className="step-timeline">
        {data.steps.map((step) => (
          <li className="step-timeline__item" key={step.order}>
            <span className="step-timeline__index">{step.order}</span>
            <div className="step-timeline__body">
              <strong>{step.name}</strong>
              <span>{stepKindLabel(step.kind)}{step.assigneeUserId ? ' · ' + nameOf(step.assigneeUserId) : ''}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AdminPage() {
  const [detailDefinitionId, setDetailDefinitionId] = useState('');
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [definitionForm, setDefinitionForm] = useState({
    code: '',
    name: '',
    description: '',
    version: '1',
  });
  const [steps, setSteps] = useState<StepDraft[]>([emptyStep()]);
  const [routeForm, setRouteForm] = useState({
    name: '',
    priority: '1',
    documentType: '',
    workflowDefinitionId: '',
  });
  const [userForm, setUserForm] = useState({
    email: '',
    temporaryPassword: '',
    firstName: '',
    lastName: '',
    role: 'Member',
  });
  const [importMode, setImportMode] = useState<'csv' | 'json'>('csv');
  const [importText, setImportText] = useState('');
  const [importOptions, setImportOptions] = useState({
    atomic: false,
    sendInvites: true,
    duplicatePolicy: 'Skip' as DuplicatePolicy,
  });
  const [importResult, setImportResult] =
    useState<BatchImportUsersResponse | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  const { data, loading, error, reload } = useApiData<AdminData>(async () => {
    const tenantId = user?.tenantId;

    if (!tenantId) {
      return { users: [], definitions: [], routes: [], warnings: [] };
    }

    const [usersResult, definitionsResult, routesResult] =
      await Promise.allSettled([
        identityApi.listTenantUsers(tenantId),
        workflowApi.listDefinitions(),
        workflowApi.listRouteRules(),
      ]);

    const warnings: string[] = [];

    if (usersResult.status === 'rejected') {
      warnings.push('Не удалось загрузить сотрудников.');
    }
    if (definitionsResult.status === 'rejected') {
      warnings.push('Не удалось загрузить маршруты.');
    }
    if (routesResult.status === 'rejected') {
      warnings.push('Не удалось загрузить правила маршрутизации.');
    }

    return {
      users: usersResult.status === 'fulfilled' ? usersResult.value : [],
      definitions:
        definitionsResult.status === 'fulfilled' ? definitionsResult.value : [],
      routes: routesResult.status === 'fulfilled' ? routesResult.value : [],
      warnings,
    };
  }, [user?.tenantId]);

  if (loading) return <Spinner label="Читаем настройки" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const activeDefinitions = data.definitions.filter(
    (definition) => definition.status === 1,
  );
  const firstAssignee = data.users.find((item) => item.isActive)?.id || '';

  function updateStep(index: number, patch: Partial<StepDraft>) {
    setSteps((current) =>
      current.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    );
  }

  function addStep() {
    setSteps((current) => [
      ...current,
      {
        ...emptyStep(),
        assigneeUserId: current[0]?.assigneeUserId || firstAssignee,
      },
    ]);
  }

  function removeStep(index: number) {
    setSteps((current) => current.filter((_, stepIndex) => stepIndex !== index));
  }

  async function createDefinition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);

    try {
      const payload: CreateDefinitionRequest = {
        code: definitionForm.code.trim(),
        name: definitionForm.name.trim(),
        description: definitionForm.description.trim(),
        version: Number(definitionForm.version || 1),
        steps: steps.map((step, index) => ({
          order: index + 1,
          name: step.name.trim(),
          kind: step.kind,
          assigneeUserId: step.assigneeUserId || firstAssignee,
          isRequired: step.isRequired,
          signaturePurpose: step.kind === 1 ? step.signaturePurpose : null,
          dueInHours: step.dueInHours ? Number(step.dueInHours) : null,
        })),
      };

      await workflowApi.createDefinition(payload);
      setDefinitionForm({ code: '', name: '', description: '', version: '1' });
      setSteps([{ ...emptyStep(), assigneeUserId: firstAssignee }]);
      pushToast('Черновик маршрута создан.', 'success');
      reload();
    } catch (createError) {
      pushToast(
        createError instanceof ApiError
          ? createError.message
          : 'Не удалось создать маршрут.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function createRouteRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);

    try {
      await workflowApi.createRouteRule({
        name: routeForm.name.trim(),
        priority: Number(routeForm.priority || 1),
        documentType: routeForm.documentType || null,
        workflowDefinitionId: routeForm.workflowDefinitionId,
      });
      setRouteForm({
        name: '',
        priority: '1',
        documentType: '',
        workflowDefinitionId: '',
      });
      pushToast('Правило маршрутизации создано.', 'success');
      reload();
    } catch (createError) {
      pushToast(
        createError instanceof ApiError
          ? createError.message
          : 'Не удалось создать правило.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.tenantId) return;
    setBusy(true);

    try {
      await identityApi.createTenantUser(user.tenantId, {
        email: userForm.email.trim(),
        temporaryPassword: userForm.temporaryPassword,
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        middleName: null,
        departmentId: null,
        managerUserId: null,
        roles: [userForm.role],
      });
      setUserForm({
        email: '',
        temporaryPassword: '',
        firstName: '',
        lastName: '',
        role: 'Member',
      });
      pushToast('Сотрудник добавлен.', 'success');
      reload();
    } catch (createError) {
      pushToast(
        createError instanceof ApiError
          ? createError.message
          : 'Не удалось добавить сотрудника.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleImportFile(file: File | undefined) {
    if (!file) return;

    const text = await file.text();
    setImportText(text);
    setImportMode(file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv');
  }

  async function importUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.tenantId) return;

    setImportBusy(true);
    setImportResult(null);

    try {
      const users = parseImportText(importMode, importText);

      if (users.length === 0) {
        throw new Error('Нет строк для импорта.');
      }

      let result = await identityApi.importUsers(user.tenantId, {
        ...importOptions,
        users,
      });
      setImportResult(result);

      for (
        let attempt = 0;
        attempt < 20 &&
        (result.status === 'Queued' || result.status === 'Processing');
        attempt += 1
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        result = await identityApi.getImport(user.tenantId, result.importId);
        setImportResult(result);
      }

      pushToast(
        `Импорт: ${result.created} создано, ${result.failed} с ошибками.`,
        result.failed > 0 ? 'error' : 'success',
      );
      reload();
    } catch (importError) {
      pushToast(
        importError instanceof ApiError
          ? importError.message
          : importError instanceof Error
            ? importError.message
            : 'Не удалось выполнить импорт.',
        'error',
      );
    } finally {
      setImportBusy(false);
    }
  }

  async function changeDefinition(
    definitionId: string,
    action: 'activate' | 'archive',
  ) {
    setBusy(true);

    try {
      if (action === 'activate') {
        await workflowApi.activateDefinition(definitionId);
      } else {
        await workflowApi.archiveDefinition(definitionId);
      }

      pushToast(
        action === 'activate' ? 'Маршрут активирован.' : 'Маршрут отправлен в архив.',
        'success',
      );
      reload();
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось изменить статус маршрута.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deactivateRoute(routeId: string) {
    setBusy(true);

    try {
      await workflowApi.deactivateRouteRule(routeId);
      pushToast('Правило отключено.', 'success');
      reload();
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось отключить правило.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Настройки компании"
        description="Люди, маршруты и правила, по которым документы находят путь."
      />

      {data.warnings.length > 0 ? (
        <div className="notice notice--danger">{data.warnings.join(' ')}</div>
      ) : null}

      {data.users.length === 0 ? (
        <div className="notice">
          В компании пока нет сотрудников. Добавьте первого — он понадобится для
          назначения шагов маршрута.
        </div>
      ) : null}

      <div className="admin-grid">
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Новый маршрут</h2>
              <p>Шаги идут сверху вниз. Первый шаг — точка входа.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={createDefinition}>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Код</span>
                <input
                  value={definitionForm.code}
                  onChange={(event) =>
                    setDefinitionForm((current) => ({
                      ...current,
                      code: event.target.value,
                    }))
                  }
                  placeholder="vacation-approval"
                  required
                />
              </label>
              <label className="field">
                <span>Версия</span>
                <input
                  type="number"
                  min={1}
                  value={definitionForm.version}
                  onChange={(event) =>
                    setDefinitionForm((current) => ({
                      ...current,
                      version: event.target.value,
                    }))
                  }
                  required
                />
              </label>
            </div>

            <label className="field">
              <span>Название</span>
              <input
                value={definitionForm.name}
                onChange={(event) =>
                  setDefinitionForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Согласование отпуска"
                required
              />
            </label>

            <label className="field">
              <span>Описание</span>
              <textarea
                rows={2}
                value={definitionForm.description}
                onChange={(event) =>
                  setDefinitionForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </label>

            <div className="step-editor">
              <div className="step-editor__header">
                <strong>Шаги</strong>
                <button className="text-button" type="button" onClick={addStep}>
                  + Добавить шаг
                </button>
              </div>

              {steps.map((step, index) => (
                <div className="step-editor__row" key={`${index}-${step.name}`}>
                  <span className="step-editor__index">{index + 1}</span>
                  <label className="field">
                    <span>Название</span>
                    <input
                      value={step.name}
                      onChange={(event) =>
                        updateStep(index, { name: event.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Тип</span>
                    <select
                      value={step.kind}
                      onChange={(event) =>
                        updateStep(index, {
                          kind: Number(event.target.value) as WorkflowStepKind,
                        })
                      }
                    >
                      <option value={0}>Согласование</option>
                      <option value={1}>Подписание</option>
                      <option value={2}>Проверка</option>
                      <option value={3}>Ознакомление</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Исполнитель</span>
                    <EmployeeSelect
                      users={data.users.filter((item) => item.isActive)}
                      value={step.assigneeUserId || firstAssignee}
                      onChange={(id) =>
                        updateStep(index, { assigneeUserId: id })
                      }
                      placeholder="Выберите сотрудника"
                    />
                  </label>
                  <label className="field">
                    <span>Срок, ч</span>
                    <input
                      type="number"
                      min={1}
                      value={step.dueInHours}
                      onChange={(event) =>
                        updateStep(index, { dueInHours: event.target.value })
                      }
                    />
                  </label>
                  {step.kind === 1 ? (
                    <label className="field">
                      <span>Цель</span>
                      <select
                        value={step.signaturePurpose}
                        onChange={(event) =>
                          updateStep(index, {
                            signaturePurpose: Number(
                              event.target.value,
                            ) as WorkflowSignaturePurpose,
                          })
                        }
                      >
                        <option value={0}>Подпись</option>
                        <option value={1}>Согласование</option>
                        <option value={2}>Свидетельствование</option>
                      </select>
                    </label>
                  ) : null}
                  <label className="check-row check-row--inline">
                    <input
                      type="checkbox"
                      checked={step.isRequired}
                      onChange={(event) =>
                        updateStep(index, { isRequired: event.target.checked })
                      }
                    />
                    <span>Обязательный</span>
                  </label>
                  {steps.length > 1 ? (
                    <button
                      className="text-button text-button--danger"
                      type="button"
                      onClick={() => removeStep(index)}
                    >
                      Удалить
                    </button>
                  ) : null}
                </div>
              ))}
            </div>

            <button
              className="button button--primary"
              disabled={busy || data.users.length === 0}
            >
              {busy ? 'Сохраняем…' : 'Создать черновик'}
            </button>
          </form>
        </section>

        <div className="admin-stack">
          <section className="surface">
            <div className="section-heading">
              <div>
                <h2>Маршруты</h2>
                <p>Активные и архивные определения.</p>
              </div>
            </div>

            {data.definitions.length === 0 ? (
              <div className="inline-empty">
                <strong>Маршрутов нет.</strong>
                <p>Создайте первый черновик слева.</p>
              </div>
            ) : (
              <div className="admin-list">
                {data.definitions.map((definition) => (
                  <article className="admin-list__item" key={definition.id}>
                    <div>
                      <strong>{definition.name}</strong>
                      <span>
                        {definition.code} · v{definition.version} ·{' '}
                        {definition.steps.length} шагов
                      </span>
                    </div>
                    <StatusBadge tone={definitionStatusTone(definition.status)}>
                      {definitionStatusLabel(definition.status)}
                    </StatusBadge>
                    <div className="admin-list__actions">
                      <button className="text-button" type="button" onClick={() => setDetailDefinitionId(definition.id)}>
                        Подробнее
                      </button>
                      {definition.status !== 1 ? (
                        <button
                          className="text-button"
                          type="button"
                          disabled={busy}
                          onClick={() => void changeDefinition(definition.id, 'activate')}
                        >
                          Активировать
                        </button>
                      ) : null}
                      {definition.status !== 2 ? (
                        <button
                          className="text-button text-button--danger"
                          type="button"
                          disabled={busy}
                          onClick={() => void changeDefinition(definition.id, 'archive')}
                        >
                          В архив
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="surface">
            <div className="section-heading">
              <div>
                <h2>Правила маршрутизации</h2>
                <p>Какой тип документа в какой маршрут отправлять.</p>
              </div>
            </div>

            {detailDefinitionId && (
              <Modal title="Шаблон маршрута" onClose={() => setDetailDefinitionId('')}>
                <DefinitionDetails definitionId={detailDefinitionId} />
              </Modal>
            )}

            <form className="form-stack form-stack--tight" onSubmit={createRouteRule}>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Название</span>
                  <input
                    value={routeForm.name}
                    onChange={(event) =>
                      setRouteForm((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label className="field">
                  <span>Приоритет</span>
                  <input
                    type="number"
                    min={1}
                    value={routeForm.priority}
                    onChange={(event) =>
                      setRouteForm((current) => ({
                        ...current,
                        priority: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>
              <label className="field">
                <span>Тип документа</span>
                <select
                  value={routeForm.documentType}
                  onChange={(event) =>
                    setRouteForm((current) => ({
                      ...current,
                      documentType: event.target.value,
                    }))
                  }
                >
                  <option value="">Любой</option>
                  {templateOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Маршрут</span>
                <select
                  value={routeForm.workflowDefinitionId}
                  onChange={(event) =>
                    setRouteForm((current) => ({
                      ...current,
                      workflowDefinitionId: event.target.value,
                    }))
                  }
                  required
                >
                  <option value="">Выберите активный маршрут</option>
                  {activeDefinitions.map((definition) => (
                    <option key={definition.id} value={definition.id}>
                      {definition.name} · v{definition.version}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button button--primary"
                disabled={busy || activeDefinitions.length === 0}
              >
                Добавить правило
              </button>
            </form>

            {data.routes.length === 0 ? (
              <div className="inline-empty">
                <strong>Правил нет.</strong>
                <p>Пока маршрут запускается вручную из документа.</p>
              </div>
            ) : (
              <div className="admin-list">
                {data.routes.map((route) => (
                  <article className="admin-list__item" key={route.id}>
                    <div>
                      <strong>{route.name}</strong>
                      <span>
                        {route.documentType
                          ? documentTemplateLabel(
                              route.documentType as DocumentTemplateType,
                            )
                          : 'Любой тип'}{' '}
                        · приоритет {route.priority} · {route.workflowDefinitionCode}
                      </span>
                    </div>
                    <StatusBadge tone={route.isActive ? 'success' : 'neutral'}>
                      {route.isActive ? 'Активно' : 'Выключено'}
                    </StatusBadge>
                    {route.isActive ? (
                      <button
                        className="text-button text-button--danger"
                        type="button"
                        disabled={busy}
                        onClick={() => void deactivateRoute(route.id)}
                      >
                        Отключить
                      </button>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="surface import-section">
        <div className="section-heading">
          <div>
            <h2>Импорт сотрудников</h2>
            <p>
              Загрузите CSV или JSON. Домены всех email должны совпадать с
              доменом компании.
            </p>
          </div>
        </div>

        <form className="form-stack" onSubmit={importUsers}>
          <div className="import-toolbar">
            <label className="field field--compact">
              <span>Формат</span>
              <select
                value={importMode}
                onChange={(event) =>
                  setImportMode(event.target.value as 'csv' | 'json')
                }
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </label>

            <label className="field field--compact field--file">
              <span>Файл</span>
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(event) => void handleImportFile(event.target.files?.[0])}
              />
            </label>

            <label className="field field--compact">
              <span>Дубликаты</span>
              <select
                value={importOptions.duplicatePolicy}
                onChange={(event) =>
                  setImportOptions((current) => ({
                    ...current,
                    duplicatePolicy: event.target.value as DuplicatePolicy,
                  }))
                }
              >
                <option value="Skip">Пропускать</option>
                <option value="Update">Обновлять</option>
                <option value="Fail">Останавливать</option>
              </select>
            </label>
          </div>

          <div className="check-row">
            <input
              type="checkbox"
              checked={importOptions.atomic}
              onChange={(event) =>
                setImportOptions((current) => ({
                  ...current,
                  atomic: event.target.checked,
                }))
              }
            />
            <span>Атомарный импорт: при ошибке не сохранять никого</span>
          </div>

          <div className="check-row">
            <input
              type="checkbox"
              checked={importOptions.sendInvites}
              onChange={(event) =>
                setImportOptions((current) => ({
                  ...current,
                  sendInvites: event.target.checked,
                }))
              }
            />
            <span>Отправлять приглашения на почту</span>
          </div>

          <label className="field">
            <span>Данные</span>
            <textarea
              rows={8}
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
              placeholder={
                importMode === 'csv'
                  ? 'email,displayName,roles,department,managerExternalId,phone,externalId\nivanov@company.ru,Иван Иванов,Member,Бухгалтерия,,+79990000000,emp-1'
                  : '[\n  {\n    "email": "ivanov@company.ru",\n    "displayName": "Иван Иванов",\n    "roles": ["Member"],\n    "department": "Бухгалтерия",\n    "phone": "+79990000000"\n  }\n]'
              }
            />
          </label>

          <button
            className="button button--primary"
            disabled={importBusy || !user?.tenantId}
          >
            {importBusy ? 'Импортируем…' : 'Импортировать сотрудников'}
          </button>
        </form>

        {importResult ? (
          <div className="import-results">
            <div className="import-summary">
              <span>
                Статус: <strong>{importJobStatusLabel(importResult.status)}</strong>
              </span>
              <span>Всего: {importResult.total}</span>
              <span>Создано: {importResult.created}</span>
              <span>Обновлено: {importResult.updated}</span>
              <span>Пропущено: {importResult.skipped}</span>
              <span>Ошибок: {importResult.failed}</span>
            </div>

            {importResult.results.length > 0 ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Статус</th>
                      <th>Приглашение</th>
                      <th>Ошибка</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importResult.results.map((row, index) => (
                      <tr key={`${row.email}-${row.externalId ?? index}`}>
                        <td>{row.email}</td>
                        <td>
                          <StatusBadge tone={importRowStatusTone(row.status)}>
                            {importRowStatusLabel(row.status)}
                          </StatusBadge>
                        </td>
                        <td>{invitationStatusLabel(row.invitationStatus)}</td>
                        <td>
                          {row.errorMessage || row.errorCode || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="surface">
        <div className="section-heading">
          <div>
            <h2>Сотрудники</h2>
            <p>Люди, которых можно назначать на шаги маршрутов.</p>
          </div>
        </div>

        <form className="inline-form" onSubmit={createUser}>
          <label className="field">
            <span>Почта</span>
            <input
              type="email"
              value={userForm.email}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, email: event.target.value }))
              }
              required
            />
          </label>
          <label className="field">
            <span>Имя</span>
            <input
              value={userForm.firstName}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  firstName: event.target.value,
                }))
              }
              required
            />
          </label>
          <label className="field">
            <span>Фамилия</span>
            <input
              value={userForm.lastName}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  lastName: event.target.value,
                }))
              }
              required
            />
          </label>
          <label className="field">
            <span>Временный пароль</span>
            <input
              type="password"
              value={userForm.temporaryPassword}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  temporaryPassword: event.target.value,
                }))
              }
              minLength={8}
              required
            />
          </label>
          <label className="field">
            <span>Роль</span>
            <select
              value={userForm.role}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, role: event.target.value }))
              }
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </select>
          </label>
          <button className="button button--primary" disabled={busy}>
            Добавить
          </button>
        </form>

        {data.users.length === 0 ? (
          <div className="inline-empty">
            <strong>Сотрудников нет.</strong>
            <p>Добавьте первого через форму выше.</p>
          </div>
        ) : (
          <div className="user-grid">
            {data.users.map((item) => (
              <article className="user-card" key={item.id}>
                <div className="avatar avatar--small">
                  {initials(
                    displayUserName(item.firstName, item.lastName),
                    item.email,
                  )}
                </div>
                <div>
                  <strong>{displayUserName(item.firstName, item.lastName)}</strong>
                  <span>{item.email}</span>
                  <small>
                    {item.roles.map(roleLabel).join(', ')} ·{' '}
                    {item.isActive ? 'активен' : 'неактивен'} ·{' '}
                    {formatDate(item.createdAt)}
                  </small>
                </div>
                <span className="user-card__id">{shortId(item.id)}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
