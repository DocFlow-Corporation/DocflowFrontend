import { useState } from 'react';
import { Link } from 'react-router-dom';
import { documentsApi } from '../api/documents';
import { workflowApi } from '../api/workflow';
import type { DocumentTemplateType } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import {
  ArrowRightIcon,
  BanIcon,
  ClockIcon,
  DocumentIcon,
  PlusIcon,
  TaskIcon,
  WorkflowIcon,
} from '../components/Icons';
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

export function DashboardPage() {
  const { hasRole } = useAuth();
  const canSeeSummary = hasRole('Admin', 'Owner');
  const [taskStatus, setTaskStatus] = useState<0 | 1>(0);
  const [workflowStatus, setWorkflowStatus] = useState<0 | 3>(0);

  const { data, loading, error, reload } = useApiData(async () => {
    const [documents, running, rejected, pending, inProgress, summary] = await Promise.all([
      documentsApi.list({ page: 1, pageSize: 4 }),
      workflowApi.list({ status: 0, take: 4 }),
      workflowApi.list({ status: 3, take: 4 }),
      workflowApi.listMyTasks({ status: 0, take: 4 }),
      workflowApi.listMyTasks({ status: 1, take: 4 }),
      canSeeSummary ? workflowApi.getDashboardSummary().catch(() => null) : null,
    ]);

    return { documents, running, rejected, pending, inProgress, summary };
  }, [canSeeSummary]);

  if (loading) return <Spinner label="Собираем сводку" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const tasks = taskStatus === 0 ? data.pending : data.inProgress;
  const workflows = workflowStatus === 0 ? data.running : data.rejected;
  const today = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const metrics = [
    { label: 'Мои активные задачи', value: data.pending.total + data.inProgress.total, tone: 'violet', icon: TaskIcon, link: '/tasks' },
    { label: 'Маршруты в работе', value: data.running.total, tone: 'blue', icon: WorkflowIcon, link: '/workflows?status=0' },
    { label: 'Отклонённые маршруты', value: data.rejected.total, tone: 'coral', icon: BanIcon, link: '/workflows?status=3' },
    { label: 'Документы в реестре', value: data.documents.totalCount, tone: 'mint', icon: DocumentIcon, link: '/documents' },
  ];

  return (
    <div className="page dashboard">
      <section className="dashboard-hero" aria-labelledby="dashboard-title">
        <div className="dashboard-hero__copy">
          <p className="dashboard-hero__date">{today}</p>
          <h1 id="dashboard-title">Мой кабинет</h1>
          <p className="dashboard-hero__description">Документы, согласования и подписи</p>
          <Link className="button dashboard-hero__action" to="/documents/new">
            <PlusIcon size={18} /> Новый документ
          </Link>
        </div>
        <div className="dashboard-hero__art" aria-hidden="true">
          <span className="dashboard-hero__tile dashboard-hero__tile--document"><DocumentIcon size={42} /></span>
          <span className="dashboard-hero__tile dashboard-hero__tile--workflow"><WorkflowIcon size={36} /></span>
          <span className="dashboard-hero__tile dashboard-hero__tile--task"><TaskIcon size={28} /></span>
        </div>
      </section>

      <section className="dashboard-metrics" aria-label="Сводка">
        {metrics.map(({ label, value, tone, icon: Icon, link }) => (
          <Link key={label} to={link} className={`dashboard-metric dashboard-metric--${tone}`}>
            <span className="dashboard-metric__icon"><Icon size={19} /></span>
            <strong>{formatNumber(value)}</strong>
            <span className="dashboard-metric__label">{label}</span>
          </Link>
        ))}
      </section>

      <div className="dashboard-panels">
        <section className="dashboard-panel dashboard-panel--tasks">
          <div className="dashboard-panel__heading">
            <h2>Мои задачи</h2>
            <Link className="text-link" to={`/tasks?status=${taskStatus}`}>
              К задачам <ArrowRightIcon size={15} />
            </Link>
          </div>
          <div className="dashboard-switch" role="group" aria-label="Статус задач">
            <button type="button" aria-pressed={taskStatus === 0} onClick={() => setTaskStatus(0)}>
              Ожидают <span>{data.pending.total}</span>
            </button>
            <button type="button" aria-pressed={taskStatus === 1} onClick={() => setTaskStatus(1)}>
              В работе <span>{data.inProgress.total}</span>
            </button>
          </div>

          <div className="dashboard-card-list">
            {tasks.items.length === 0 && <p className="dashboard-empty">Задач в этом статусе пока нет.</p>}
            {tasks.items.map((task) => (
              <Link key={task.id} className="dashboard-card" to={`/tasks/${task.id}`}>
                <div className="dashboard-card__top">
                  <StatusBadge tone={taskStatusTone(task.status)}>{taskStatusLabel(task.status)}</StatusBadge>
                  <time dateTime={task.assignedAt}>{formatDateTime(task.assignedAt)}</time>
                </div>
                <strong>{task.documentTitle}</strong>
                <span className="dashboard-card__subtitle">{task.stepName}{task.stepName !== stepKindLabel(task.stepKind) && ' · ' + stepKindLabel(task.stepKind)}</span>
                <div className="dashboard-card__footer">
                  <span><ClockIcon size={15} />{task.dueAt ? `До ${formatDate(task.dueAt)}` : 'Без срока'}</span>
                  <ArrowRightIcon size={16} />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="dashboard-panel dashboard-panel--routes">
          <div className="dashboard-panel__heading">
            <h2>Маршруты документов</h2>
            <Link className="text-link" to={`/workflows?status=${workflowStatus}`}>
              К маршрутам <ArrowRightIcon size={15} />
            </Link>
          </div>
          <div className="dashboard-switch" role="group" aria-label="Статус маршрутов">
            <button type="button" aria-pressed={workflowStatus === 0} onClick={() => setWorkflowStatus(0)}>
              В работе <span>{data.running.total}</span>
            </button>
            <button type="button" aria-pressed={workflowStatus === 3} onClick={() => setWorkflowStatus(3)}>
              Отклонены <span>{data.rejected.total}</span>
            </button>
          </div>

          <div className="dashboard-card-list">
            {workflows.items.length === 0 && <p className="dashboard-empty">Маршрутов в этом статусе пока нет.</p>}
            {workflows.items.map((workflow) => (
              <Link key={workflow.id} className="dashboard-card" to={`/workflows/${workflow.id}`}>
                <div className="dashboard-card__top">
                  <StatusBadge tone={workflowStatusTone(workflow.status)}>{workflowStatusLabel(workflow.status)}</StatusBadge>
                  <time dateTime={workflow.startedAt}>{formatDateTime(workflow.startedAt)}</time>
                </div>
                <strong>{workflow.documentTitle}</strong>
                <span className="dashboard-card__subtitle">{documentTemplateLabel(workflow.documentType as DocumentTemplateType)}</span>
                <div className="dashboard-card__footer">
                  <span><WorkflowIcon size={15} />{workflow.currentStep?.name ?? (workflow.completedAt ? `Завершён ${formatDate(workflow.completedAt)}` : 'Шаг ещё не назначен')}</span>
                  <ArrowRightIcon size={16} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="surface surface--flush dashboard-documents">
        <div className="section-heading section-heading--padded">
          <h2>Недавние документы</h2>
          <Link className="text-link" to="/documents">Открыть реестр <ArrowRightIcon size={15} /></Link>
        </div>
        {data.documents.items.length === 0 ? (
          <p className="inline-empty inline-empty--padded">Документов пока нет.</p>
        ) : (
          <div className="document-rows">
            {data.documents.items.map((document) => (
              <Link key={document.id} className="document-row" to={`/documents/${document.id}`}>
                <span className="document-row__type">{documentTemplateLabel(document.templateType)}</span>
                <div>
                  <strong>{document.name}</strong>
                  <span>Версия {document.currentVersionNumber ?? '—'} · {formatDate(document.updatedAt)}</span>
                </div>
                <StatusBadge tone={documentStatusTone(document.status)}>{documentStatusLabel(document.status)}</StatusBadge>
              </Link>
            ))}
          </div>
        )}
      </section>

      {data.summary && (
        <section className="dashboard-report" aria-label="Сводка по компании">
          <span>Активных маршрутов в компании <strong>{formatNumber(data.summary.activeWorkflows)}</strong></span>
          <span>Завершено за месяц <strong>{formatNumber(data.summary.completedThisMonth)}</strong></span>
          {data.summary.averageSigningHours != null && (
            <span>Среднее время подписи <strong>{formatNumber(data.summary.averageSigningHours)} ч</strong></span>
          )}
        </section>
      )}
    </div>
  );
}
