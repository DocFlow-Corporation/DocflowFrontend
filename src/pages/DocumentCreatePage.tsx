import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { documentsApi } from '../api/documents';
import { identityApi } from '../api/identity';
import type { DocumentDetails, DocumentTemplateType } from '../api/types';
import {
  EmployeeSelect,
  employeeName,
  type EmployeeOption,
} from '../components/EmployeeSelect';
import { ErrorState } from '../components/ErrorState';
import { Spinner } from '../components/Spinner';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useApiData } from '../hooks/useApiData';

const templates: Array<{
  value: DocumentTemplateType;
  title: string;
  description: string;
}> = [
  {
    value: 'VacationRequest',
    title: 'Заявление на отпуск',
    description: 'Сотрудник, должность, даты и количество дней.',
  },
  {
    value: 'TerminationOrder',
    title: 'Приказ о прекращении договора',
    description: 'Номер приказа, сотрудник, должность и причина.',
  },
  {
    value: 'PersonalData',
    title: 'Персональные данные',
    description: 'Карточка сотрудника: имя, возраст и адрес.',
  },
];

function toIsoDate(value: string) {
  return new Date(`${value}T00:00:00Z`).toISOString();
}

export function DocumentVersionPage() {
  const { documentId = '' } = useParams();
  const { data, loading, error, reload } = useApiData(() => documentsApi.get(documentId), [documentId]);

  if (loading) return <Spinner label="Открываем документ" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return data ? <DocumentCreatePage key={data.id} document={data} /> : null;
}

export function DocumentCreatePage({ document }: { document?: DocumentDetails }) {
  const returnPath = document ? `/documents/${document.id}` : '/documents';
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [templateType, setTemplateType] =
    useState<DocumentTemplateType>(document?.templateType ?? 'VacationRequest');
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, string>>({
    employeeName: '',
    position: '',
    startDate: '',
    endDate: '',
    daysCount: '',
    reason: '',
    orderNumber: '',
    terminationDate: '',
    personName: '',
    age: '',
    address: '',
  });
  const [employeeId, setEmployeeId] = useState('');
  const [assigneeUserId, setAssigneeUserId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    data: employeesData,
    loading: employeesLoading,
    error: employeesError,
  } = useApiData(() => identityApi.searchUsers(), []);
  const employees = employeesData ?? [];

  function update(field: string, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function selectEmployee(id: string, employee: EmployeeOption | null) {
    setEmployeeId(id);

    if (!employee) return;

    const name = employeeName(employee);
    update('employeeName', name);
    update('personName', name);
  }

  function buildContent(): Record<string, unknown> {
    switch (templateType) {
      case 'PersonalData':
        return {
          name: values.personName,
          age: Number(values.age || 0),
          address: values.address,
        };
      case 'TerminationOrder':
        return {
          orderNumber: values.orderNumber,
          employeeName: values.employeeName,
          position: values.position,
          terminationDate: toIsoDate(values.terminationDate),
          reason: values.reason,
        };
      case 'VacationRequest':
      default:
        return {
          employeeName: values.employeeName,
          position: values.position,
          startDate: toIsoDate(values.startDate),
          endDate: toIsoDate(values.endDate),
          daysCount: Number(values.daysCount || 0),
          reason: values.reason || null,
        };
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!employeeId) {
      setError('Выберите сотрудника из списка.');
      return;
    }

    setSubmitting(true);

    try {
      const content = buildContent();
      const result = document
        ? await documentsApi.addVersion(document.id, content)
        : await documentsApi.create({ name: name.trim(), documentTemplateType: templateType, content });

      pushToast(document ? 'Версия добавлена. PDF готовится.' : 'Документ создан. PDF готовится.', 'success');

      const params = new URLSearchParams();

      if (assigneeUserId) {
        params.set('assignee', assigneeUserId);
      }

      const query = params.toString();
      navigate(`/documents/${result.documentId}${query ? `?${query}` : ''}`);
    } catch (createError) {
      setError(
        createError instanceof ApiError
          ? createError.message
          : 'Не удалось создать документ. Проверьте поля.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page page--narrow">
      <PageHeader
        title={document ? 'Новая версия' : 'Новый документ'}
        description={document?.name ?? 'Выберите шаблон и заполните данные документа.'}
        actions={
          <Link className="button button--ghost" to={returnPath}>
            {document ? 'К документу' : 'К реестру'}
          </Link>
        }
      />

      <form className="form-layout" onSubmit={onSubmit}>
        {!document && (<>
        <section className="surface form-section">
          <div className="section-heading">
            <div>
              <h2>Шаблон</h2>
              <p>От него зависит набор полей и внешний вид PDF.</p>
            </div>
          </div>

          <div className="template-grid">
            {templates.map((template) => (
              <button
                key={template.value}
                className={`template-option ${
                  templateType === template.value ? 'template-option--active' : ''
                }`}
                type="button"
                onClick={() => setTemplateType(template.value)}
              >
                <strong>{template.title}</strong>
                <span>{template.description}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="surface form-section">
          <div className="section-heading">
            <div>
              <h2>Маршрут</h2>
              <p>
                Можно оставить пустым — тогда маршрут запустится по настроенному
                шаблону. Или выберите сотрудника для ручного запуска.
              </p>
            </div>
          </div>

          <label className="field">
            <span>Согласующий</span>
            <EmployeeSelect
              users={employees}
              value={assigneeUserId}
              onChange={(id) => setAssigneeUserId(id)}
              placeholder="По шаблону маршрута"
              loading={employeesLoading}
              disabled={Boolean(employeesError)}
            />
          </label>

          {employeesError ? (
            <p className="field-hint">
              Не удалось загрузить список сотрудников. Маршрут можно запустить
              позже в карточке документа.
            </p>
          ) : null}
        </section>
        </>)}

        <section className="surface form-section">
          <div className="section-heading">
            <div>
              <h2>Данные документа</h2>
              <p>Название увидят участники маршрута и получатели писем.</p>
            </div>
          </div>

          {!document && (
          <label className="field">
            <span>Название</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Например, отпуск Иванова в марте"
              required
            />
          </label>
          )}

          {templateType === 'VacationRequest' ? (
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Сотрудник</span>
                <EmployeeSelect
                  users={employees}
                  value={employeeId}
                  onChange={selectEmployee}
                  loading={employeesLoading}
                  disabled={Boolean(employeesError)}
                />
              </label>
              <label className="field">
                <span>Должность</span>
                <input
                  value={values.position}
                  onChange={(event) => update('position', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Дата начала</span>
                <input
                  type="date"
                  value={values.startDate}
                  onChange={(event) => update('startDate', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Дата окончания</span>
                <input
                  type="date"
                  value={values.endDate}
                  onChange={(event) => update('endDate', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Количество дней</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={values.daysCount}
                  onChange={(event) => update('daysCount', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Причина</span>
                <input
                  value={values.reason}
                  onChange={(event) => update('reason', event.target.value)}
                  placeholder="Необязательно"
                />
              </label>
            </div>
          ) : null}

          {templateType === 'TerminationOrder' ? (
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Номер приказа</span>
                <input
                  value={values.orderNumber}
                  onChange={(event) => update('orderNumber', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Сотрудник</span>
                <EmployeeSelect
                  users={employees}
                  value={employeeId}
                  onChange={selectEmployee}
                  loading={employeesLoading}
                  disabled={Boolean(employeesError)}
                />
              </label>
              <label className="field">
                <span>Должность</span>
                <input
                  value={values.position}
                  onChange={(event) => update('position', event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Дата увольнения</span>
                <input
                  type="date"
                  value={values.terminationDate}
                  onChange={(event) => update('terminationDate', event.target.value)}
                  required
                />
              </label>
              <label className="field field--wide">
                <span>Причина</span>
                <input
                  value={values.reason}
                  onChange={(event) => update('reason', event.target.value)}
                  required
                />
              </label>
            </div>
          ) : null}

          {templateType === 'PersonalData' ? (
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Имя</span>
                <EmployeeSelect
                  users={employees}
                  value={employeeId}
                  onChange={selectEmployee}
                  loading={employeesLoading}
                  disabled={Boolean(employeesError)}
                />
              </label>
              <label className="field">
                <span>Возраст</span>
                <input
                  type="number"
                  min={0}
                  max={150}
                  value={values.age}
                  onChange={(event) => update('age', event.target.value)}
                  required
                />
              </label>
              <label className="field field--wide">
                <span>Адрес</span>
                <input
                  value={values.address}
                  onChange={(event) => update('address', event.target.value)}
                />
              </label>
            </div>
          ) : null}

          {error ? <div className="form-error">{error}</div> : null}

          <div className="form-actions">
            <Link className="button button--ghost" to={returnPath}>
              Отмена
            </Link>
            <button className="button button--primary" disabled={submitting}>
              {submitting ? 'Сохраняем…' : document ? 'Добавить версию' : 'Создать документ'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
