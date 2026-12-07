import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import type {
  BatchImportUsersResponse,
  DuplicatePolicy,
  ImportUserItemRequest,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useApiData } from '../hooks/useApiData';
import {
  displayUserName,
  formatDate,
  initials,
  roleLabel,
  shortId,
} from '../utils/format';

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

export function AdminPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);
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

  const { data: users, loading, error, reload } = useApiData(async () => {
    const tenantId = user?.tenantId;
    return tenantId ? identityApi.listTenantUsers(tenantId) : [];
  }, [user?.tenantId]);

  if (loading) return <Spinner label="Читаем настройки" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!users) return null;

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

  return (
    <div className="page">
      <PageHeader
        title="Настройки компании"
        description="Сотрудники и импорт учётных записей."
      />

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

        {users.length === 0 ? (
          <div className="inline-empty">
            <strong>Сотрудников нет.</strong>
            <p>Добавьте первого через форму выше.</p>
          </div>
        ) : (
          <div className="user-grid">
            {users.map((item) => (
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
