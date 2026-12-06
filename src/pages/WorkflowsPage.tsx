import { Link, useSearchParams } from 'react-router-dom';
import { workflowApi } from '../api/workflow';
import type {
  WorkflowInstanceStatus,
  WorkflowListItem,
  WorkflowPagedResult,
} from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useApiData } from '../hooks/useApiData';
import {
  formatDate,
  formatDateTime,
  shortId,
  workflowStatusLabel,
  workflowStatusTone,
} from '../utils/format';
import { useState } from 'react';

const statusOptions: Array<{ value: WorkflowInstanceStatus; label: string }> = [
  { value: 0, label: 'В работе' },
  { value: 1, label: 'Приостановлен' },
  { value: 2, label: 'Завершён' },
  { value: 3, label: 'Отклонён' },
  { value: 4, label: 'Отменён' },
];

export function WorkflowsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const documentId = searchParams.get('documentId') || '';
  const status = statusOptions.find((option) => String(option.value) === searchParams.get('status'))?.value ?? '';
  const [page, setPage] = useState(0);

  const { data, loading, error, reload } = useApiData<
    WorkflowPagedResult<WorkflowListItem>
  >(
    () =>
      workflowApi.list({
        status,
        documentId: documentId || undefined,
        skip: page * 20,
        take: 20,
      }),
    [status, documentId, page],
  );

  function changeStatus(value: WorkflowInstanceStatus | '') {
    setPage(0);
    const next = new URLSearchParams(searchParams);
    if (value === '') next.delete('status');
    else next.set('status', String(value));
    setSearchParams(next);
  }

  return (
    <div className="page">
      <PageHeader
        title="Маршруты"
        description="Согласования и подписи, которые двигают документы."
        actions={
          <Link className="button button--ghost" to="/documents">
            К документам
          </Link>
        }
      />

      <section className="toolbar" aria-label="Фильтры маршрутов">
        <label className="field field--compact">
          <span className="visually-hidden">Статус</span>
          <select
            value={status}
            onChange={(event) =>
              changeStatus(
                event.target.value === ''
                  ? ''
                  : (Number(event.target.value) as WorkflowInstanceStatus),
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

        {documentId ? (
          <span className="filter-note">
            Только по документу {shortId(documentId)}
          </span>
        ) : null}

        <span className="toolbar__count">
          {data ? `${data.total} маршрутов` : ' '}
        </span>
      </section>

      {loading ? <Spinner label="Читаем маршруты" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}

      {data && !loading ? (
        data.items.length === 0 ? (
          <EmptyState
            title="Маршрутов пока нет"
            description="Запустите маршрут со страницы документа — он появится здесь."
            action={
              <Link className="button button--primary" to="/documents">
                Открыть документы
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Документ</th>
                    <th>Текущий шаг</th>
                    <th>Статус</th>
                    <th>Запущен</th>
                    <th>Завершён</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td>
                        <Link className="table-link" to={`/workflows/${workflow.id}`}>
                          <strong>{workflow.documentTitle}</strong>
                          <span>{workflow.documentType}</span>
                        </Link>
                      </td>
                      <td>
                        {workflow.currentStep ? (
                          <span>
                            {workflow.currentStep.name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusBadge tone={workflowStatusTone(workflow.status)}>
                          {workflowStatusLabel(workflow.status)}
                        </StatusBadge>
                      </td>
                      <td>{formatDateTime(workflow.startedAt)}</td>
                      <td>{workflow.completedAt ? formatDate(workflow.completedAt) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
