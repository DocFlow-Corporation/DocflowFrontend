import { Link } from 'react-router-dom';
import { documentsApi } from '../api/documents';
import type {
  DocumentStatus,
  DocumentSummary,
  DocumentTemplateType,
  PagedResult,
} from '../api/types';
import { EmptyState } from '../components/EmptyState';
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
  shortId,
} from '../utils/format';
import { useState } from 'react';

const templateOptions: Array<{ value: DocumentTemplateType; label: string }> = [
  { value: 'PersonalData', label: 'Персональные данные' },
  { value: 'VacationRequest', label: 'Заявление на отпуск' },
  { value: 'TerminationOrder', label: 'Приказ о прекращении договора' },
];

const statusOptions: Array<{ value: DocumentStatus; label: string }> = [
  { value: 'Draft', label: 'Черновик' },
  { value: 'OnSignature', label: 'На подписании' },
  { value: 'Signed', label: 'Подписан' },
  { value: 'Rejected', label: 'Отклонён' },
  { value: 'Canceled', label: 'Отменён' },
];

export function DocumentsPage() {
  const [search, setSearch] = useState('');
  const [templateType, setTemplateType] = useState<DocumentTemplateType | ''>('');
  const [status, setStatus] = useState<DocumentStatus | ''>('');
  const [page, setPage] = useState(1);

  const { data, loading, error, reload } = useApiData<PagedResult<DocumentSummary>>(
    () =>
      documentsApi.list({
        search: search.trim() || undefined,
        templateType: templateType || undefined,
        status: status || undefined,
        page,
        pageSize: 20,
      }),
    [search, templateType, status, page],
  );

  function changeFilter<T>(setter: (value: T) => void, value: T) {
    setPage(1);
    setter(value);
  }

  return (
    <div className="page">
      <PageHeader
        title="Реестр документов"
        description="Все версии, статусы и маршруты в одном месте."
        actions={
          <Link className="button button--primary" to="/documents/new">
            Новый документ
          </Link>
        }
      />

      <section className="toolbar" aria-label="Фильтры документов">
        <label className="field field--compact field--search">
          <span className="visually-hidden">Поиск</span>
          <input
            value={search}
            onChange={(event) => changeFilter(setSearch, event.target.value)}
            placeholder="Найти документ по названию"
          />
        </label>

        <label className="field field--compact">
          <span className="visually-hidden">Тип</span>
          <select
            value={templateType}
            onChange={(event) =>
              changeFilter(setTemplateType, event.target.value as DocumentTemplateType | '')
            }
          >
            <option value="">Все типы</option>
            {templateOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field field--compact">
          <span className="visually-hidden">Статус</span>
          <select
            value={status}
            onChange={(event) =>
              changeFilter(setStatus, event.target.value as DocumentStatus | '')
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
          {data ? `${data.totalCount} документов` : ' '}
        </span>
      </section>

      {loading ? <Spinner label="Читаем реестр" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}

      {data && !loading ? (
        data.items.length === 0 ? (
          <EmptyState
            title="По этому запросу ничего нет"
            description="Измените фильтры или создайте первый документ."
            action={
              <Link className="button button--primary" to="/documents/new">
                Создать документ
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
                    <th>Тип</th>
                    <th>Версия</th>
                    <th>Статус</th>
                    <th>Обновлён</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((document) => (
                    <tr key={document.id}>
                      <td>
                        <Link className="table-link" to={`/documents/${document.id}`}>
                          <strong>{document.name}</strong>
                          <span>{shortId(document.id)}</span>
                        </Link>
                      </td>
                      <td>{documentTemplateLabel(document.templateType)}</td>
                      <td>
                        {document.currentVersionNumber ?? '—'}
                        <span className="muted"> из {document.versionCount}</span>
                      </td>
                      <td>
                        <StatusBadge tone={documentStatusTone(document.status)}>
                          {documentStatusLabel(document.status)}
                        </StatusBadge>
                      </td>
                      <td>{formatDate(document.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.totalPages && data.totalPages > 1 ? (
              <div className="pagination">
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={data.page <= 1}
                >
                  Назад
                </button>
                <span>
                  Страница {data.page} из {data.totalPages}
                </span>
                <button
                  className="button button--ghost"
                  type="button"
                  onClick={() =>
                    setPage((value) => Math.min(data.totalPages ?? value, value + 1))
                  }
                  disabled={data.page >= data.totalPages}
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
