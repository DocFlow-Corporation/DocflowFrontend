import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { workflowApi } from '../api/workflow';
import type {
  WorkflowPagedResult,
  WorkflowTaskListItem,
  WorkflowTaskStatus,
} from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useApiData } from '../hooks/useApiData';
import {
  formatDate,
  stepKindLabel,
  taskStatusLabel,
  taskStatusTone,
} from '../utils/format';

const statusOptions: Array<{ value: WorkflowTaskStatus; label: string }> = [
  { value: 0, label: 'Ожидает' },
  { value: 1, label: 'В работе' },
  { value: 2, label: 'Завершена' },
  { value: 3, label: 'Отклонена' },
  { value: 4, label: 'Отменена' },
  { value: 5, label: 'Просрочена' },
];

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = statusOptions.find((option) => String(option.value) === searchParams.get('status'))?.value ?? '';
  const [page, setPage] = useState(0);

  const { data, loading, error, reload } = useApiData<
    WorkflowPagedResult<WorkflowTaskListItem>
  >(
    () =>
      workflowApi.listMyTasks({
        status,
        skip: page * 20,
        take: 20,
      }),
    [status, page],
  );

  function changeStatus(value: WorkflowTaskStatus | '') {
    setPage(0);
    const next = new URLSearchParams(searchParams);
    if (value === '') next.delete('status');
    else next.set('status', String(value));
    setSearchParams(next);
  }

  return (
    <div className="page">
      <PageHeader
        title="Мои задачи"
        description="Документы, где ждут именно вашего решения."
        actions={
          <Link className="button button--ghost" to="/workflows">
            Все маршруты
          </Link>
        }
      />

      <section className="toolbar" aria-label="Фильтры задач">
        <label className="field field--compact">
          <span className="visually-hidden">Статус</span>
          <select
            value={status}
            onChange={(event) =>
              changeStatus(
                event.target.value === ''
                  ? ''
                  : (Number(event.target.value) as WorkflowTaskStatus),
              )
            }
          >
            <option value="">Все статусы</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <span className="toolbar__count">
          {data ? `${data.total} задач` : ' '}
        </span>
      </section>

      {loading ? <Spinner label="Собираем задачи" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}

      {data && !loading ? (
        data.items.length === 0 ? (
          <EmptyState
            title="Задач нет"
            description="Когда вас назначат исполнителем, задача появится здесь."
            action={
              <Link className="button button--primary" to="/documents">
                Открыть документы
              </Link>
            }
          />
        ) : (
          <>
            <div className="task-grid">
              {data.items.map((task) => (
                <Link key={task.id} className="task-card" to={`/tasks/${task.id}`}>
                  <div className="task-card__top">
                    <StatusBadge tone={taskStatusTone(task.status)}>
                      {taskStatusLabel(task.status)}
                    </StatusBadge>
                    <span className="task-card__due">
                      {task.dueAt ? `до ${formatDate(task.dueAt)}` : 'без срока'}
                    </span>
                  </div>
                  <h2>{task.stepName}</h2>
                  <p>{task.documentTitle}</p>
                  <div className="task-card__footer">
                    <span>{stepKindLabel(task.stepKind)}</span>
                    <span>{task.documentType}</span>
                  </div>
                </Link>
              ))}
            </div>

            {data.total > data.take ? (
              <div className="pagination">
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                  disabled={page === 0}
                >
                  Назад
                </button>
                <span>
                  {page * data.take + 1}–{Math.min((page + 1) * data.take, data.total)} из{' '}
                  {data.total}
                </span>
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => setPage((value) => value + 1)}
                  disabled={(page + 1) * data.take >= data.total}
                >
                  Вперёд
                </button>
              </div>
            ) : null}
          </>
        )
      ) : null}
    </div>
  );
}
