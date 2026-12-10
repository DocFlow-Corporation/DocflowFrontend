import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import type { DirectoryUser, StartWorkflowResult, StartWorkflowStep } from '../api/types';
import { workflowApi } from '../api/workflow';
import { useAuth } from '../auth/AuthContext';
import { useApiData } from '../hooks/useApiData';
import { employeeName, EmployeeSelect } from './EmployeeSelect';
import { ArrowRightIcon, PlusIcon } from './Icons';
import { Modal } from './Modal';

interface StepDraft {
  id: string;
  assigneeUserId: string;
  kind: StartWorkflowStep['kind'];
  name: string;
  dueInHours: string;
  suggestedRole?: string;
}

function createStep(assigneeUserId = ''): StepDraft {
  return { id: crypto.randomUUID(), assigneeUserId, kind: 0, name: '', dueInHours: '' };
}

const employeeRoles: Readonly<Record<string, string>> = {
  администратор: 'admin',
  бухгалтер: 'accountant',
  директор: 'director',
  кадровик: 'hr',
  менеджер: 'manager',
  руководитель: 'manager',
  юрист: 'lawyer',
  аудитор: 'auditor',
  владелец: 'owner',
};

function normalizeEmployeeQuery(value: string) {
  return value.trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ');
}

function findSuggestedAssignee(hint: string, employees: DirectoryUser[]) {
  const query = normalizeEmployeeQuery(hint);
  if (!query) return '';

  const active = employees.filter((employee) => employee.isActive);
  const named = active.filter((employee) => {
    const { email, firstName, lastName, middleName } = employee;
    const names = [email, employeeName(employee), `${firstName} ${lastName}`, `${lastName} ${firstName}`];
    if (middleName) names.push(`${lastName} ${firstName} ${middleName}`, `${firstName} ${middleName} ${lastName}`);
    return names.some((name) => normalizeEmployeeQuery(name) === query);
  });
  if (named.length) return named.length === 1 ? named[0].id : '';

  const role = Object.hasOwn(employeeRoles, query) ? employeeRoles[query] : query;
  const byRole = active.filter((employee) => employee.roles.some((code) => code.toLowerCase() === role));
  return byRole.length === 1 ? byRole[0].id : '';
}

function launchError(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'workflow.assignee_not_found': return 'Один из исполнителей недоступен. Выберите сотрудника ещё раз.';
      case 'workflow.no_admin_assignee': return 'В компании нет доступного администратора для первого согласования.';
      case 'workflow.document_not_draft': return 'Запустить маршрут можно только для черновика.';
      case 'workflow.document_hash_missing': return 'Дождитесь готовности PDF и запустите маршрут снова.';
      case 'workflow.document_unavailable': return 'Версия документа недоступна. Проверьте, готов ли PDF.';
      case 'workflow.document_forbidden': return 'У вас нет права запустить маршрут для этого документа.';
      default: return error.message;
    }
  }

  return 'Не удалось запустить маршрут. Повторите попытку.';
}

export function StartWorkflowDialog({
  documentId,
  versionId,
  initialAssigneeId,
  onClose,
  onStarted,
}: {
  documentId: string;
  versionId: string;
  initialAssigneeId?: string;
  onClose: () => void;
  onStarted: (result: StartWorkflowResult) => void;
}) {
  const { hasRole } = useAuth();
  const [steps, setSteps] = useState(() => [createStep(initialAssigneeId)]);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [description, setDescription] = useState('');
  const [generating, setGenerating] = useState(false);
  const [draftError, setDraftError] = useState('');
  const draftRequest = useRef<AbortController | null>(null);
  useEffect(() => () => draftRequest.current?.abort(), []);
  const pendingRequest = useRef(false);
  const lastSubmission = useRef<{ payload: string; key: string } | null>(null);
  const { data: employees, loading, error: directoryError, reload } = useApiData(
    () => identityApi.searchUsers('', 200),
  );

  const firstStep = steps[0];
  const firstAssignee = employees?.find(({ id }) => id === firstStep.assigneeUserId);
  const startsWithAdminApproval = firstStep.kind === 0 &&
    firstAssignee?.roles.some((role) => role.toLowerCase() === 'admin');
  const addsAdminApproval = !hasRole('Admin', 'Owner') && !startsWithAdminApproval;
  const canStart = Boolean(employees?.length) && !loading && !directoryError &&
    steps.every((step) => employees?.some((employee) => employee.id === step.assigneeUserId));

  function changeStep(id: string, patch: Partial<Omit<StepDraft, 'id'>>) {
    setSteps((current) => current.map((step) => step.id === id ? { ...step, ...patch } : step));
  }

  function moveStep(index: number, direction: -1 | 1) {
    setSteps((current) => {
      const next = [...current];
      const target = index + direction;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function suggestRoute() {
    if (!description.trim() || draftRequest.current || pendingRequest.current) return;
    const controller = new AbortController();
    draftRequest.current = controller;
    setGenerating(true);
    setDraftError('');
    try {
      const draft = await workflowApi.suggestRoute(description.trim(), controller.signal);
      if (controller.signal.aborted) return;
      if (!draft.steps.length) {
        setDraftError('Укажите, кто и в каком порядке согласует или подписывает документ.');
        return;
      }
      const suggested = draft.steps.map(({ role, kind }): StepDraft => ({
        ...createStep(findSuggestedAssignee(role, employees ?? [])),
        kind: kind === 'Signature' ? 1 : 0,
        suggestedRole: role,
      }));
      setSteps((current) => {
        const first = current[0];
        const empty = current.length === 1 && first.kind === 0 && !first.name &&
          !first.assigneeUserId && !first.dueInHours && !first.suggestedRole;
        return empty ? suggested : [...current, ...suggested];
      });
    } catch (error) {
      if (!controller.signal.aborted)
        setDraftError(error instanceof ApiError ? error.message : 'Не удалось получить черновик. Попробуйте ещё раз.');
    } finally {
      if (!controller.signal.aborted) setGenerating(false);
      draftRequest.current = null;
    }
  }

  function close() {
    if (!pendingRequest.current) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canStart || pendingRequest.current || draftRequest.current) return;

    const routeSteps: StartWorkflowStep[] = steps.map((step) => ({
      assigneeUserId: step.assigneeUserId,
      kind: step.kind,
      name: step.name.trim() || undefined,
      dueInHours: step.dueInHours ? Number(step.dueInHours) : undefined,
    }));

    const payload = JSON.stringify(routeSteps);
    if (lastSubmission.current?.payload !== payload) {
      lastSubmission.current = { payload, key: crypto.randomUUID() };
    }

    pendingRequest.current = true;
    setStarting(true);
    setStartError('');

    try {
      const result = await workflowApi.start(documentId, versionId, routeSteps, lastSubmission.current.key);
      onStarted(result);
    } catch (error) {
      setStartError(launchError(error));
    } finally {
      pendingRequest.current = false;
      setStarting(false);
    }
  }

  return (
    <Modal title="Запустить маршрут" onClose={close}>
      <form className="form-stack route-builder" onSubmit={(event) => void submit(event)}>
        <p className="modal-copy">Укажите исполнителей в порядке, в котором они получат задачи.</p>
        {addsAdminApproval && (
          <p className="route-builder__admin">
            <strong>Шаг 1 · Согласование администратора</strong>
            <span>Сервис добавит его перед выбранными шагами.</span>
          </p>
        )}
        {Boolean(directoryError) && (
          <div className="form-error" role="alert">
            Не удалось загрузить сотрудников.{' '}
            <button type="button" className="text-button" onClick={reload}>Повторить</button>
          </div>
        )}
        {employees?.length === 0 && !loading && !directoryError && (
          <p className="field-hint">В компании нет доступных сотрудников.</p>
        )}
        <div className="form-stack">
          <label className="field">
            <span>Маршрут по описанию</span>
            <textarea rows={2} maxLength={2000} value={description}
              onChange={(event) => { setDescription(event.target.value); setDraftError(''); }}
              placeholder="Сначала бухгалтер согласует, потом директор подписывает"
              disabled={starting || generating} />
          </label>
          <button type="button" className="button button--ghost"
            disabled={starting || generating || loading || !description.trim()}
            onClick={() => void suggestRoute()}>
            {generating ? 'Готовим шаги…' : 'Добавить шаги по описанию'}
          </button>
          {draftError && <p className="form-error" role="alert">{draftError}</p>}
        </div>
        <ol className="route-builder__steps">
          {steps.map((step, index) => {
            const order = index + (addsAdminApproval ? 2 : 1);
            return (
              <li className="route-builder__step" key={step.id}>
                <div className="route-builder__heading">
                  <strong>Шаг {order}</strong>
                  {steps.length > 1 && (
                    <div className="route-builder__order">
                      <button
                        type="button"
                        className="icon-button route-builder__up"
                        aria-label={`Поднять шаг ${order}`}
                        title="Поднять шаг"
                        onClick={() => moveStep(index, -1)}
                        disabled={starting || index === 0}
                      ><ArrowRightIcon size={16} /></button>
                      <button
                        type="button"
                        className="icon-button route-builder__down"
                        aria-label={`Опустить шаг ${order}`}
                        title="Опустить шаг"
                        onClick={() => moveStep(index, 1)}
                        disabled={starting || index === steps.length - 1}
                      ><ArrowRightIcon size={16} /></button>
                      <button
                        type="button"
                        className="text-button text-button--danger"
                        aria-label={`Удалить шаг ${order}`}
                        onClick={() => setSteps((current) => current.filter(({ id }) => id !== step.id))}
                        disabled={starting}
                      >Удалить</button>
                    </div>
                  )}
                </div>
                <div className="form-grid form-grid--two">
                  <label className="field">
                    <span>Исполнитель{step.suggestedRole ? ` · ${step.suggestedRole}` : ''}</span>
                    <EmployeeSelect
                      users={employees ?? []}
                      value={step.assigneeUserId}
                      onChange={(id) => changeStep(step.id, { assigneeUserId: id })}
                      loading={loading}
                      disabled={starting || Boolean(directoryError)}
                    />
                  </label>
                  <label className="field">
                    <span>Действие</span>
                    <select
                      value={step.kind}
                      onChange={(event) => changeStep(step.id, { kind: event.target.value === '1' ? 1 : 0 })}
                      disabled={starting}
                    >
                      <option value={0}>Согласовать</option>
                      <option value={1}>Подписать</option>
                    </select>
                  </label>
                </div>
                <details className="route-builder__details">
                  <summary>Название и срок</summary>
                  <div className="form-grid form-grid--two">
                    <label className="field">
                      <span>Название шага</span>
                      <input
                        value={step.name}
                        onChange={(event) => changeStep(step.id, { name: event.target.value })}
                        placeholder={step.kind === 0 ? 'Согласование' : 'Подписание'}
                        maxLength={256}
                        disabled={starting}
                      />
                    </label>
                    <label className="field">
                      <span>Часов от запуска</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={step.dueInHours}
                        onChange={(event) => changeStep(step.id, { dueInHours: event.target.value })}
                        placeholder="Без срока"
                        disabled={starting}
                      />
                    </label>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="button button--ghost route-builder__add"
          onClick={() => setSteps((current) => [...current, createStep()])}
          disabled={starting}
        ><PlusIcon size={16} /> Добавить шаг</button>
        {startError && <p className="form-error" role="alert">{startError}</p>}
        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={close} disabled={starting}>Отмена</button>
          <button className="button button--primary" disabled={!canStart || starting || generating}>
            {starting ? 'Запускаем…' : 'Запустить'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
