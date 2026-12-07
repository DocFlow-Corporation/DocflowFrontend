import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { documentsApi } from '../api/documents';
import { identityApi } from '../api/identity';
import type { DocumentContent, DocumentDetails, DocumentTemplateType } from '../api/types';
import { EmployeeSelect, employeeName, type EmployeeOption } from '../components/EmployeeSelect';
import { ErrorState } from '../components/ErrorState';
import { ArrowRightIcon, DocumentIcon, PlusIcon } from '../components/Icons';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { useToast } from '../components/Toast';
import { useApiData } from '../hooks/useApiData';
import { documentTemplateLabel } from '../utils/format';

const initialFields = {
  employeeName: '',
  position: '',
  startDate: '',
  endDate: '',
  daysCount: '',
  reason: '',
  orderNumber: '',
  terminationDate: '',
  lastName: '',
  firstName: '',
  middleName: '',
  age: '',
  gender: '',
  address: '',
};

type DraftFields = typeof initialFields;

interface Field {
  key: keyof DraftFields;
  label: string;
  type?: 'date' | 'number' | 'gender';
  optional?: boolean;
  min?: number;
  max?: number;
}

const templates: Record<DocumentTemplateType, { description: string; fields: Field[] }> = {
  VacationRequest: {
    description: 'Сотрудник, должность и период отпуска.',
    fields: [
      { key: 'employeeName', label: 'ФИО сотрудника' },
      { key: 'position', label: 'Должность' },
      { key: 'startDate', label: 'Дата начала', type: 'date' },
      { key: 'endDate', label: 'Дата окончания', type: 'date' },
      { key: 'daysCount', label: 'Количество дней', type: 'number', min: 1, max: 365 },
      { key: 'reason', label: 'Причина', optional: true },
    ],
  },
  TerminationOrder: {
    description: 'Номер приказа, сотрудник, дата и основание.',
    fields: [
      { key: 'orderNumber', label: 'Номер приказа' },
      { key: 'employeeName', label: 'ФИО сотрудника' },
      { key: 'position', label: 'Должность' },
      { key: 'terminationDate', label: 'Дата увольнения', type: 'date' },
      { key: 'reason', label: 'Причина' },
    ],
  },
  PersonalData: {
    description: 'ФИО, возраст, пол и адрес сотрудника.',
    fields: [
      { key: 'lastName', label: 'Фамилия' },
      { key: 'firstName', label: 'Имя' },
      { key: 'middleName', label: 'Отчество' },
      { key: 'age', label: 'Возраст', type: 'number', min: 1, max: 150 },
      { key: 'gender', label: 'Пол', type: 'gender' },
      { key: 'address', label: 'Адрес', optional: true },
    ],
  },
};

interface SectionDraft {
  id: string;
  heading: string;
  text: string;
}

interface SignatureDraft {
  id: string;
  name: string;
  role: string;
}

const maxBlocks = 50;
const previewDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });

function previewValue(field: Field, value: string) {
  if (field.type === 'gender') return value === 'Male' ? 'Мужской' : 'Женский';
  if (field.type === 'date') {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : previewDate.format(date);
  }
  return value;
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  const reordered = [...items];
  [reordered[target], reordered[index]] = [reordered[index], reordered[target]];
  return reordered;
}

function BuilderBlock({
  title,
  index,
  count,
  move,
  remove,
  children,
}: {
  title: string;
  index: number;
  count: number;
  move: (direction: -1 | 1) => void;
  remove: () => void;
  children: ReactNode;
}) {
  return (
    <li className="document-builder__block">
      <div className="document-builder__block-header">
        <strong>{title}</strong>
        <div className="document-builder__block-actions">
          {count > 1 && (
            <>
              <button
                type="button"
                className="icon-button document-builder__up"
                aria-label={`Поднять: ${title}`}
                onClick={() => move(-1)}
                disabled={index === 0}
              ><ArrowRightIcon size={16} /></button>
              <button
                type="button"
                className="icon-button document-builder__down"
                aria-label={`Опустить: ${title}`}
                onClick={() => move(1)}
                disabled={index === count - 1}
              ><ArrowRightIcon size={16} /></button>
            </>
          )}
          <button
            type="button"
            className="text-button text-button--danger"
            aria-label={`Удалить: ${title}`}
            onClick={remove}
          >
            Удалить
          </button>
        </div>
      </div>
      {children}
    </li>
  );
}

function DocumentDraftPreview({
  title,
  template,
  fields,
  intro,
  sections,
  signatures,
}: {
  title: string;
  template: DocumentTemplateType;
  fields: DraftFields;
  intro: string;
  sections: SectionDraft[];
  signatures: SignatureDraft[];
}) {
  return (
    <aside className="document-builder__preview" aria-labelledby="document-preview-heading">
      <div className="document-builder__preview-header">
        <DocumentIcon size={18} />
        <h2 id="document-preview-heading">Предпросмотр</h2>
      </div>
      <div className="document-builder__preview-viewport" tabIndex={0} aria-label="Макет документа">
        <article className="document-paper">
          <span className="document-paper__type">{documentTemplateLabel(template)}</span>
          <h3>{title.trim() || 'Название документа'}</h3>
          {intro.trim() && <p className="document-paper__text">{intro.trim()}</p>}
          <dl className="document-paper__fields">
            {templates[template].fields.map((field) => {
              const value = fields[field.key].trim();
              if (!value && field.optional) return null;
              return (
                <div key={field.key}>
                  <dt>{field.label}</dt>
                  <dd>{value ? previewValue(field, value) : '—'}</dd>
                </div>
              );
            })}
          </dl>
          {sections.map((section) => (
            (section.heading.trim() || section.text.trim()) && (
              <section key={section.id} className="document-paper__section">
                {section.heading.trim() && <h4>{section.heading.trim()}</h4>}
                {section.text.trim() && <p className="document-paper__text">{section.text.trim()}</p>}
              </section>
            )
          ))}
          {signatures.some((signature) => signature.name.trim() || signature.role.trim()) && (
            <section className="document-paper__signatures">
              <h4>Подписанты</h4>
              <ul>
                {signatures.map((signature) => (
                  (signature.name.trim() || signature.role.trim()) && (
                    <li key={signature.id}>
                      <div>
                        {signature.role.trim() && <span>{signature.role.trim()}</span>}
                        <strong>{signature.name.trim() || 'Имя подписанта'}</strong>
                      </div>
                      <span className="document-paper__signature-line" aria-hidden="true" />
                    </li>
                  )
                ))}
              </ul>
            </section>
          )}
        </article>
      </div>
    </aside>
  );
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
  const [templateType, setTemplateType] = useState<DocumentTemplateType>(
    document?.templateType ?? 'VacationRequest',
  );
  const [name, setName] = useState(document?.name ?? '');
  const [fields, setFields] = useState(initialFields);
  const [intro, setIntro] = useState('');
  const [sections, setSections] = useState<SectionDraft[]>([]);
  const [signatures, setSignatures] = useState<SignatureDraft[]>([]);
  const [employeeId, setEmployeeId] = useState('');
  const [assigneeUserId, setAssigneeUserId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    data: employeesData,
    loading: employeesLoading,
    error: employeesError,
  } = useApiData(() => identityApi.searchUsers('', 200));
  const employees = employeesData ?? [];

  function updateField(key: keyof DraftFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function selectEmployee(id: string, employee: EmployeeOption | null) {
    setEmployeeId(id);
    if (!employee) return;

    const directoryEntry = employees.find((entry) => entry.id === id);
    setFields((current) => ({
      ...current,
      employeeName: employeeName(employee),
      firstName: directoryEntry?.firstName ?? '',
      lastName: directoryEntry?.lastName ?? '',
      middleName: directoryEntry?.middleName ?? '',
    }));
  }

  function updateSection(id: string, patch: Partial<Pick<SectionDraft, 'heading' | 'text'>>) {
    setSections((current) => current.map((section) => section.id === id ? { ...section, ...patch } : section));
  }

  function updateSignature(id: string, patch: Partial<Pick<SignatureDraft, 'name' | 'role'>>) {
    setSignatures((current) => current.map((signature) => signature.id === id ? { ...signature, ...patch } : signature));
  }

  function buildContent(): DocumentContent {
    const required: DocumentContent['required'] = { intro: intro.trim() || null };

    for (const field of templates[templateType].fields) {
      const value = fields[field.key].trim();
      if (field.type === 'number') {
        required[field.key] = Number(value);
      } else {
        required[field.key] = field.type === 'date' ? `${value}T00:00:00Z` : value || null;
      }
    }

    return {
      required,
      mainInformation: sections.map(({ heading, text }, index) => ({
        heading: heading.trim(),
        text: text.trim(),
        order: index + 1,
      })),
      signatures: signatures.map(({ name: signatureName, role }, index) => ({
        name: signatureName.trim(),
        role: role.trim() || null,
        order: index + 1,
      })),
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');

    const missing = templates[templateType].fields.find((field) => !field.optional && !fields[field.key].trim());
    if (!name.trim() || missing) {
      setError(missing ? `Заполните поле «${missing.label}».` : 'Укажите название документа.');
      return;
    }
    if (sections.some((section) => !section.heading.trim() || !section.text.trim())) {
      setError('Заполните заголовок и текст каждого добавленного раздела.');
      return;
    }
    if (signatures.some((signature) => !signature.name.trim())) {
      setError('Укажите имя каждого добавленного подписанта.');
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
      if (assigneeUserId) params.set('assignee', assigneeUserId);
      const query = params.toString();
      navigate(`/documents/${result.documentId}${query ? `?${query}` : ''}`);
    } catch (createError) {
      setError(createError instanceof ApiError ? createError.message : 'Не удалось сохранить документ. Проверьте поля.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page document-builder">
      <PageHeader
        title={document ? 'Новая версия' : 'Конструктор документа'}
        description={document?.name}
        actions={
          <>
            <a className="button button--ghost document-builder__preview-link" href="#document-preview-heading">К предпросмотру</a>
            <Link className="button button--ghost" to={returnPath}>
              {document ? 'К документу' : 'К реестру'}
            </Link>
          </>
        }
      />

      <div className="document-builder__layout">
        <form className="form-layout document-builder__form" onSubmit={(event) => void onSubmit(event)}>
          <fieldset className="document-builder__fieldset" disabled={submitting}>
            <section className="surface document-builder__section">
              <h2>Обязательная информация</h2>
              {!document && (
                <div className="document-builder__templates" role="group" aria-label="Тип документа">
                  {(Object.keys(templates) as DocumentTemplateType[]).map((template) => (
                    <button
                      key={template}
                      className={`template-option${templateType === template ? ' template-option--active' : ''}`}
                      type="button"
                      aria-pressed={templateType === template}
                      onClick={() => setTemplateType(template)}
                    >
                      <strong>{documentTemplateLabel(template)}</strong>
                      <span>{templates[template].description}</span>
                    </button>
                  ))}
                </div>
              )}
              {!document && (
                <label className="field">
                  <span>Название</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
                </label>
              )}
              <label className="field">
                <span>Заполнить из справочника</span>
                <EmployeeSelect
                  users={employees}
                  value={employeeId}
                  onChange={selectEmployee}
                  loading={employeesLoading}
                  disabled={Boolean(employeesError)}
                  placeholder="Выбрать сотрудника"
                />
                {Boolean(employeesError) && <small>Данные сотрудника можно ввести вручную.</small>}
              </label>
              <div className="form-grid form-grid--two">
                {templates[templateType].fields.map((field) => (
                  <label className="field" key={field.key}>
                    <span>{field.label}</span>
                    {field.type === 'gender' ? (
                      <select value={fields.gender} onChange={(event) => updateField('gender', event.target.value)} required>
                        <option value="">Выберите</option>
                        <option value="Male">Мужской</option>
                        <option value="Female">Женский</option>
                      </select>
                    ) : (
                      <input
                        type={field.type ?? 'text'}
                        value={fields[field.key]}
                        onChange={(event) => updateField(field.key, event.target.value)}
                        min={field.key === 'endDate' ? fields.startDate || undefined : field.min}
                        max={field.type === 'date' ? '9999-12-31' : field.max}
                        placeholder={field.optional ? 'Необязательно' : undefined}
                        required={!field.optional}
                      />
                    )}
                  </label>
                ))}
              </div>
              <label className="field">
                <span>Вступление</span>
                <textarea value={intro} rows={3} maxLength={5000} placeholder="Необязательно" onChange={(event) => setIntro(event.target.value)} />
              </label>
              <details className="document-builder__route">
                <summary>Первый исполнитель маршрута</summary>
                <label className="field">
                  <span>Сотрудник для запуска маршрута</span>
                  <EmployeeSelect
                    users={employees}
                    value={assigneeUserId}
                    onChange={(id) => setAssigneeUserId(id)}
                    placeholder="Выбрать при запуске"
                    loading={employeesLoading}
                    disabled={Boolean(employeesError)}
                  />
                  <small>Маршрут запускается из карточки после сборки PDF.</small>
                </label>
              </details>
            </section>

            <section className="surface document-builder__section">
              <div className="document-builder__section-header">
                <h2>Основная информация</h2>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setSections((current) => [...current, { id: crypto.randomUUID(), heading: '', text: '' }])}
                  disabled={sections.length >= maxBlocks}
                ><PlusIcon size={16} /> Добавить раздел</button>
              </div>
              {sections.length > 0 && (
                <ol className="document-builder__blocks">
                  {sections.map((section, index) => (
                    <BuilderBlock
                      key={section.id}
                      title={`Раздел ${index + 1}`}
                      index={index}
                      count={sections.length}
                      move={(direction) => setSections((current) => moveItem(current, index, direction))}
                      remove={() => setSections((current) => current.filter(({ id }) => id !== section.id))}
                    >
                      <label className="field">
                        <span>Заголовок раздела</span>
                        <input value={section.heading} maxLength={200} onChange={(event) => updateSection(section.id, { heading: event.target.value })} required />
                      </label>
                      <label className="field">
                        <span>Текст раздела</span>
                        <textarea value={section.text} rows={4} maxLength={10000} onChange={(event) => updateSection(section.id, { text: event.target.value })} required />
                      </label>
                    </BuilderBlock>
                  ))}
                </ol>
              )}
            </section>

            <section className="surface document-builder__section">
              <div className="document-builder__section-header">
                <h2>Подписанты в PDF</h2>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setSignatures((current) => [...current, { id: crypto.randomUUID(), name: '', role: '' }])}
                  disabled={signatures.length >= maxBlocks}
                ><PlusIcon size={16} /> Добавить подписанта</button>
              </div>
              {signatures.length > 0 && (
                <ol className="document-builder__blocks">
                  {signatures.map((signature, index) => (
                    <BuilderBlock
                      key={signature.id}
                      title={`Подписант ${index + 1}`}
                      index={index}
                      count={signatures.length}
                      move={(direction) => setSignatures((current) => moveItem(current, index, direction))}
                      remove={() => setSignatures((current) => current.filter(({ id }) => id !== signature.id))}
                    >
                      <div className="form-grid form-grid--two">
                        <label className="field">
                          <span>Имя подписанта</span>
                          <input value={signature.name} maxLength={200} onChange={(event) => updateSignature(signature.id, { name: event.target.value })} required />
                        </label>
                        <label className="field">
                          <span>Роль</span>
                          <input value={signature.role} maxLength={100} placeholder="Например, директор" onChange={(event) => updateSignature(signature.id, { role: event.target.value })} />
                        </label>
                      </div>
                    </BuilderBlock>
                  ))}
                </ol>
              )}
            </section>

          </fieldset>

          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <Link className="button button--ghost" to={returnPath}>Отмена</Link>
            <button type="submit" className="button button--primary" disabled={submitting}>
              {submitting ? 'Сохраняем…' : document ? 'Добавить версию' : 'Создать документ'}
            </button>
          </div>
        </form>

        <DocumentDraftPreview
          title={name}
          template={templateType}
          fields={fields}
          intro={intro}
          sections={sections}
          signatures={signatures}
        />
      </div>
    </div>
  );
}
