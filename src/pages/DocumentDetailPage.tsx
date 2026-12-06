import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { documentsApi } from '../api/documents';
import { identityApi } from '../api/identity';
import { workflowApi } from '../api/workflow';
import type {
  DocumentDetails,
  DocumentVersion,
  WorkflowListItem,
} from '../api/types';
import { EmployeeSelect } from '../components/EmployeeSelect';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { PdfPreview } from '../components/PdfPreview';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useUserDirectory } from '../components/UserDirectoryProvider';
import { useApiData } from '../hooks/useApiData';
import {
  documentStatusLabel,
  documentStatusTone,
  documentTemplateLabel,
  formatDateTime,
  shortId,
  workflowStatusLabel,
  workflowStatusTone,
} from '../utils/format';

interface DocumentPageData {
  document: DocumentDetails;
  workflows: WorkflowListItem[];
}

export function DocumentDetailPage() {
  const { documentId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { nameOf } = useUserDirectory();
  const [downloadingId, setDownloadingId] = useState('');
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [startMode, setStartMode] = useState<'template' | 'employee'>(
    searchParams.get('assignee') ? 'employee' : 'template',
  );
  const [assigneeUserId, setAssigneeUserId] = useState(
    searchParams.get('assignee') ?? '',
  );
  const [previewVersionId, setPreviewVersionId] = useState('');

  const {
    data: employeesData,
    loading: employeesLoading,
  } = useApiData(() => identityApi.searchUsers(), []);
  const employees = employeesData ?? [];

  const { data, loading, error, reload } = useApiData<DocumentPageData>(async () => {
    const [document, workflows] = await Promise.all([
      documentsApi.get(documentId),
      workflowApi.list({ documentId, skip: 0, take: 20 }),
    ]);

    return { document, workflows: workflows.items };
  }, [documentId]);

  if (loading) return <Spinner label="Открываем документ" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { document, workflows } = data;
  const currentVersion =
    document.versions.find((version) => version.id === document.currentVersionId) ??
    document.versions[0];
  const canStart =
    !document.isDeleted &&
    currentVersion?.status === 'Draft' &&
    !workflows.some((workflow) => workflow.documentVersionId === currentVersion.id && (workflow.status === 0 || workflow.status === 1));
  const canAddVersion = !document.isDeleted && (
    !currentVersion || currentVersion.status === 'Draft' || currentVersion.status === 'Rejected'
  );

  async function removeDocument() {
    setRemoving(true);
    try {
      await documentsApi.remove(document.id);
      pushToast('Документ удалён.', 'success');
      navigate('/documents');
    } catch (removeError) {
      pushToast(removeError instanceof ApiError ? removeError.message : 'Не удалось удалить документ.', 'error');
      setRemoving(false);
    }
  }

  async function downloadPdf(version: DocumentVersion) {
    setDownloadingId(version.id);

    try {
      const file = await documentsApi.downloadPdf(document.id, version.id);
      const url = URL.createObjectURL(file.blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = file.fileName || `${document.name}-v${version.versionNumber}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      pushToast(
        downloadError instanceof ApiError
          ? downloadError.message
          : 'Не удалось скачать PDF.',
        'error',
      );
    } finally {
      setDownloadingId('');
    }
  }

  async function startWorkflow() {
    if (!currentVersion) return;

    if (startMode === 'employee' && !assigneeUserId) {
      pushToast('Выберите сотрудника для маршрута.', 'error');
      return;
    }

    setStarting(true);

    try {
      const result = await workflowApi.start(
        document.id,
        currentVersion.id,
        startMode === 'employee' ? assigneeUserId : undefined,
      );
      pushToast('Маршрут запущен.', 'success');
      setStartOpen(false);
      navigate(`/workflows/${result.workflowId}`);
    } catch (startError) {
      if (
        startError instanceof ApiError &&
        startError.code === 'workflow.no_route_definition'
      ) {
        setStartMode('employee');
        pushToast(
          'Для этого типа не настроен шаблон. Выберите сотрудника.',
          'error',
        );
      } else {
        pushToast(
          startError instanceof ApiError
            ? startError.message
            : 'Не удалось запустить маршрут.',
          'error',
        );
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title={document.name}
        description={`${documentTemplateLabel(document.templateType)} · ${shortId(document.id)}`}
        actions={
          <>
            <Link className="button button--ghost" to="/documents">
              К реестру
            </Link>
            {currentVersion ? (
              <button
                className="button button--ghost"
                type="button"
                onClick={() => void downloadPdf(currentVersion)}
                disabled={
                  downloadingId === currentVersion.id ||
                  currentVersion.pdfStatus !== 'Ready'
                }
              >
                {downloadingId === currentVersion.id
                  ? 'Скачиваем…'
                  : currentVersion.pdfStatus === 'Ready'
                    ? 'Скачать PDF'
                    : 'PDF готовится'}
              </button>
            ) : null}
            {canAddVersion && (
              <Link className="button button--ghost" to={`/documents/${document.id}/versions/new`}>Новая версия</Link>
            )}
            {!document.isDeleted && (
              <button type="button" className="button button--danger" onClick={() => setRemoveOpen(true)}>Удалить</button>
            )}
            {canStart ? (
              <button
                className="button button--primary"
                type="button"
                onClick={() => setStartOpen(true)}
                disabled={starting}
              >
                Запустить маршрут
              </button>
            ) : null}
          </>
        }
      />

      {document.isDeleted ? (
        <div className="notice notice--danger">Документ помечен удалённым.</div>
      ) : null}

      <div className="detail-grid">
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Карточка</h2>
              <p>Основные сведения и текущее состояние.</p>
            </div>
            {currentVersion ? (
              <StatusBadge tone={documentStatusTone(currentVersion.status)}>
                {documentStatusLabel(currentVersion.status)}
              </StatusBadge>
            ) : null}
          </div>

          <dl className="detail-list">
            <div>
              <dt>Тип</dt>
              <dd>{documentTemplateLabel(document.templateType)}</dd>
            </div>
            <div>
              <dt>Автор</dt>
              <dd>{nameOf(document.authorId)}</dd>
            </div>
            <div>
              <dt>Создан</dt>
              <dd>{formatDateTime(document.createdAt)}</dd>
            </div>
            <div>
              <dt>Обновлён</dt>
              <dd>{formatDateTime(document.updatedAt)}</dd>
            </div>
            <div>
              <dt>Текущая версия</dt>
              <dd>{currentVersion ? `v${currentVersion.versionNumber}` : '—'}</dd>
            </div>
            <div>
              <dt>Версий</dt>
              <dd>{document.versions.length}</dd>
            </div>
          </dl>
        </section>

        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Маршруты</h2>
              <p>Связанные процессы по этому документу.</p>
            </div>
            <Link className="text-link" to={`/workflows?documentId=${document.id}`}>
              Все
            </Link>
          </div>

          {workflows.length === 0 ? (
            <div className="inline-empty">
              <strong>Маршрут ещё не запущен.</strong>
              <p>
                {canStart
                  ? 'Нажмите «Запустить маршрут», чтобы отправить документ на согласование.'
                  : 'Дождитесь готовности PDF или нужного статуса версии.'}
              </p>
            </div>
          ) : (
            <div className="workflow-list">
              {workflows.map((workflow) => (
                <Link
                  key={workflow.id}
                  className="workflow-row"
                  to={`/workflows/${workflow.id}`}
                >
                  <div>
                    <strong>{workflow.currentStep?.name || 'Маршрут'}</strong>
                    <span>{formatDateTime(workflow.startedAt)}</span>
                  </div>
                  <StatusBadge tone={workflowStatusTone(workflow.status)}>
                    {workflowStatusLabel(workflow.status)}
                  </StatusBadge>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="surface surface--flush">
        <div className="section-heading section-heading--padded">
          <div>
            <h2>Документ</h2>
            <p>Предпросмотр PDF обновляется автоматически после сборки.</p>
          </div>
          {previewVersionId && previewVersionId !== currentVersion?.id ? (
            <button
              className="text-button"
              type="button"
              onClick={() => setPreviewVersionId('')}
            >
              Вернуться к текущей версии
            </button>
          ) : null}
        </div>

        <div className="pdf-preview-wrap">
          <PdfPreview
            documentId={document.id}
            versionId={previewVersionId || currentVersion?.id}
          />
        </div>
      </section>

      <section className="surface surface--flush">
        <div className="section-heading section-heading--padded">
          <div>
            <h2>Версии</h2>
            <p>Каждая версия хранит свой статус и PDF.</p>
          </div>
        </div>

        {document.versions.length === 0 ? (
          <EmptyState
            title="Версий пока нет"
            description="Версия появится после создания документа."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Версия</th>
                  <th>Статус</th>
                  <th>PDF</th>
                  <th>Создана</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {document.versions.map((version) => (
                  <tr key={version.id}>
                    <td>
                      <strong>v{version.versionNumber}</strong>
                      <span className="muted"> · {shortId(version.id)}</span>
                    </td>
                    <td>
                      <StatusBadge tone={documentStatusTone(version.status)}>
                        {documentStatusLabel(version.status)}
                      </StatusBadge>
                    </td>
                    <td>{version.pdfStatus === 'Ready' ? 'Готов' : version.pdfStatus}</td>
                    <td>{formatDateTime(version.createdAt)}</td>
                    <td className="table-actions">
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setPreviewVersionId(version.id)}
                        disabled={version.pdfStatus !== 'Ready'}
                      >
                        Просмотреть
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => void downloadPdf(version)}
                        disabled={
                          downloadingId === version.id || version.pdfStatus !== 'Ready'
                        }
                      >
                        {downloadingId === version.id ? 'Скачиваем…' : 'Скачать'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {removeOpen && (
        <Modal title="Удалить документ" onClose={() => { if (!removing) setRemoveOpen(false); }}>
          <div className="form-stack">
            <p>Документ «{document.name}» будет удалён из реестра.</p>
            <div className="form-actions">
              <button type="button" className="button button--ghost" disabled={removing} onClick={() => setRemoveOpen(false)}>Отмена</button>
              <button type="button" className="button button--danger" disabled={removing} onClick={() => void removeDocument()}>
                {removing ? 'Удаляем…' : 'Удалить документ'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {startOpen ? (
        <Modal title="Запустить маршрут" onClose={() => setStartOpen(false)}>
          <div className="form-stack">
            <p className="modal-copy">
              Выберите готовый шаблон маршрута или укажите сотрудника, который
              должен согласовать документ.
            </p>

            <label className="check-row">
              <input
                type="radio"
                name="start-mode"
                checked={startMode === 'template'}
                onChange={() => setStartMode('template')}
              />
              <span>По шаблону</span>
            </label>

            <label className="check-row">
              <input
                type="radio"
                name="start-mode"
                checked={startMode === 'employee'}
                onChange={() => setStartMode('employee')}
              />
              <span>Выбрать сотрудника</span>
            </label>

            {startMode === 'employee' ? (
              <label className="field">
                <span>Согласующий</span>
                <EmployeeSelect
                  users={employees}
                  value={assigneeUserId}
                  onChange={(id) => setAssigneeUserId(id)}
                  loading={employeesLoading}
                  placeholder="Выберите сотрудника"
                />
              </label>
            ) : null}

            <div className="form-actions">
              <button
                className="button button--ghost"
                type="button"
                onClick={() => setStartOpen(false)}
                disabled={starting}
              >
                Отмена
              </button>
              <button
                className="button button--primary"
                type="button"
                onClick={() => void startWorkflow()}
                disabled={
                  starting ||
                  (startMode === 'employee' && !assigneeUserId)
                }
              >
                {starting ? 'Запускаем…' : 'Запустить'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
