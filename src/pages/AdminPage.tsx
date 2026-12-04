import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import { workflowApi } from '../api/workflow';
import type {
  AdminUser,
  CreateDefinitionRequest,
  DocumentTemplateType,
  RouteRule,
  WorkflowDefinition,
  WorkflowSignaturePurpose,
  WorkflowStepKind,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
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
} from '../utils/format';

interface AdminData {
  users: AdminUser[];
  definitions: WorkflowDefinition[];
  routes: RouteRule[];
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

export function AdminPage() {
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

  const { data, loading, error, reload } = useApiData<AdminData>(async () => {
    const tenantId = user?.tenantId;

    if (!tenantId) {
      return { users: [], definitions: [], routes: [] };
    }

    const [users, definitions, routes] = await Promise.all([
      identityApi.listTenantUsers(tenantId),
      workflowApi.listDefinitions(),
      workflowApi.listRouteRules(),
    ]);

    return { users, definitions, routes };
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
                    <select
                      value={step.assigneeUserId || firstAssignee}
                      onChange={(event) =>
                        updateStep(index, { assigneeUserId: event.target.value })
                      }
                      required
                    >
                      <option value="">Выберите</option>
                      {data.users
                        .filter((item) => item.isActive)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {displayUserName(item.firstName, item.lastName, item.email)}
                          </option>
                        ))}
                    </select>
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
