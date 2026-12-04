import { Link } from 'react-router-dom';
import { documentsApi } from '../api/documents';
import { workflowApi } from '../api/workflow';
import type {
  DocumentSummary,
  WorkflowDashboardSummary,
  WorkflowListItem,
  WorkflowTaskListItem,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useApiData } from '../hooks/useApiData';
import {
  documentStatusLabel,
  documentStatusTone,
  documentTemplateLabel,
  formatDate,
  formatDateTime,
  formatNumber,
  stepKindLabel,
  taskStatusLabel,
  taskStatusTone,
  workflowStatusLabel,
  workflowStatusTone,
} from '../utils/format';

interface DashboardData {
  documentCount: number;
  workflowTotal: number;
  tasks: WorkflowTaskListItem[];
  taskTotal: number;
  recentWorkflows: WorkflowListItem[];
  recentDocuments: DocumentSummary[];
  summary: WorkflowDashboardSummary | null;
}

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const canSeeSummary = hasRole('Admin', 'Owner');

  const { data, loading, error, reload } = useApiData<DashboardData>(async () => {
    const [documents, workflows, tasks] = await Promise.all([
      documentsApi.list({ page: 1, pageSize: 4 }),
      workflowApi.list({ skip: 0, take: 4 }),
      workflowApi.listMyTasks({ skip: 0, take: 5 }),
    ]);

    let summary: WorkflowDashboardSummary | null = null;

    if (canSeeSummary) {
      try {
        summary = await workflowApi.getDashboardSummary();
      } catch {
        summary = null;
      }
    }

    return {
      documentCount: documents.totalCount,
      workflowTotal: workflows.total,
      tasks: tasks.items,
      taskTotal: tasks.total,
      recentWorkflows: workflows.items,
      recentDocuments: documents.items,
      summary,
    };
  }, [canSeeSummary]);

  if (loading) return <Spinner label="Собираем сводку" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const today = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <div className="page">
      <PageHeader
        title="Реестр в движении"
        description={`${today}. ${user?.email ?? ''}`}
        actions={
          <>
            <Link className="button button--primary" to="/documents/new">
              Новый документ
            </Link>
            <Link className="button button--ghost" to="/tasks">
              Мои задачи
            </Link>
          </>
        }
      />

      <section className="ledger-strip" aria-label="Сводка">
        <div className="ledger-strip__item">
          <span>Активные задачи</span>
          <strong>{formatNumber(data.taskTotal)}</strong>
          <small>требуют вашего решения</small>
        </div>
        <div className="ledger-strip__item">
          <span>Маршруты в работе</span>
          <strong>{formatNumber(data.summary?.activeWorkflows ?? data.workflowTotal)}</strong>
          <small>запущены в компании</small>
        </div>
        <div className="ledger-strip__item">
          <span>Документы</span>
          <strong>{formatNumber(data.documentCount)}</strong>
          <small>в реестре компании</small>
        </div>
        <div className="ledger-strip__item">
          <span>Завершено за месяц</span>
          <strong>{formatNumber(data.summary?.completedThisMonth)}</strong>
          <small>
            {data.summary?.averageSigningHours
              ? `средняя подпись ${data.summary.averageSigningHours.toFixed(1)} ч`
              : 'по данным маршрутов'}
          </small>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>На вашем столе</h2>
              <p>Задачи, где вы назначены исполнителем.</p>
            </div>
            <Link className="text-link" to="/tasks">
              Все задачи
            </Link>
          </div>

          {data.tasks.length === 0 ? (
            <div className="inline-empty">
              <strong>Задач нет.</strong>
              <p>Новые назначения появятся здесь.</p>
            </div>
          ) : (
            <div className="task-list">
              {data.tasks.map((task) => (
                <Link key={task.id} className="task-row" to={`/tasks/${task.id}`}>
                  <div className="task-row__mark" aria-hidden="true" />
                  <div className="task-row__body">
                    <strong>{task.stepName}</strong>
                    <span>
                      {task.documentTitle} · {stepKindLabel(task.stepKind)}
                    </span>
                  </div>
                  <div className="task-row__meta">
                    <StatusBadge tone={taskStatusTone(task.status)}>
                      {taskStatusLabel(task.status)}
                    </StatusBadge>
                    <span>{task.dueAt ? formatDate(task.dueAt) : 'без срока'}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Последние маршруты</h2>
              <p>Чем сейчас живут документы компании.</p>
            </div>
            <Link className="text-link" to="/workflows">
              Все маршруты
            </Link>
          </div>

          {data.recentWorkflows.length === 0 ? (
            <div className="inline-empty">
              <strong>Маршрутов пока нет.</strong>
              <p>Запустите первый маршрут из карточки документа.</p>
            </div>
          ) : (
            <div className="workflow-list">
              {data.recentWorkflows.map((workflow) => (
                <Link
                  key={workflow.id}
                  className="workflow-row"
                  to={`/workflows/${workflow.id}`}
                >
                  <div>
                    <strong>{workflow.documentTitle}</strong>
                    <span>
                      {workflow.currentStep?.name || 'Маршрут завершён'} ·{' '}
                      {formatDateTime(workflow.startedAt)}
                    </span>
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
            <h2>Свежие документы</h2>
            <p>Последние записи в реестре компании.</p>
          </div>
          <Link className="text-link" to="/documents">
            Открыть реестр
          </Link>
        </div>

        {data.recentDocuments.length === 0 ? (
          <div className="inline-empty inline-empty--padded">
            <strong>Реестр пуст.</strong>
            <p>Создайте первый документ — он появится здесь.</p>
          </div>
        ) : (
          <div className="document-rows">
            {data.recentDocuments.map((document) => (
              <Link
                key={document.id}
                className="document-row"
                to={`/documents/${document.id}`}
              >
                <span className="document-row__type">
                  {documentTemplateLabel(document.templateType)}
                </span>
                <div>
                  <strong>{document.name}</strong>
                  <span>
                    версия {document.currentVersionNumber ?? '—'} ·{' '}
                    {formatDate(document.updatedAt)}
                  </span>
                </div>
                <StatusBadge tone={documentStatusTone(document.status)}>
                  {documentStatusLabel(document.status)}
                </StatusBadge>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
