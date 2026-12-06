import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { workflowApi } from '../api/workflow';
import type { WorkflowDetails } from '../api/types';
import { ErrorState } from '../components/ErrorState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useUserDirectory } from '../components/UserDirectoryProvider';
import { useApiData } from '../hooks/useApiData';
import {
  formatDateTime,
  shortId,
  stepKindLabel,
  stepStatusLabel,
  stepStatusTone,
  taskStatusLabel,
  taskStatusTone,
  workflowStatusLabel,
  workflowStatusTone,
} from '../utils/format';

export function WorkflowDetailPage() {
  const { workflowId = '' } = useParams();
  const { pushToast } = useToast();
  const { nameOf } = useUserDirectory();
  const [commentStepId, setCommentStepId] = useState('');
  const [comment, setComment] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelComment, setCancelComment] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useApiData<WorkflowDetails>(
    async () => {
      const [workflow, comments] = await Promise.all([
        workflowApi.get(workflowId),
        workflowApi.listComments(workflowId),
      ]);
      return { ...workflow, comments };
    },
    [workflowId],
  );

  if (loading) return <Spinner label="Открываем маршрут" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const workflow = data;
  const commentSteps = new Map(data.tasks.map((task) => [task.stepId, task.stepName]));
  const canCancel = workflow.status === 0 || workflow.status === 1;

  function stepNumber(order: number) {
    const index = workflow.steps.findIndex((step) => step.order === order);
    return index >= 0 ? index + 1 : order + 1;
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);

    try {
      await workflowApi.addComment(workflow.id, comment.trim(), commentStepId || undefined);
      setComment('');
      pushToast('Комментарий добавлен.', 'success');
      reload();
    } catch (commentError) {
      pushToast(
        commentError instanceof ApiError
          ? commentError.message
          : 'Не удалось добавить комментарий.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancelWorkflow() {
    setBusy(true);

    try {
      await workflowApi.cancel(workflow.id, cancelComment.trim() || undefined);
      setCancelOpen(false);
      setCancelComment('');
      pushToast('Маршрут отменён.', 'success');
      reload();
    } catch (cancelError) {
      pushToast(
        cancelError instanceof ApiError
          ? cancelError.message
          : 'Не удалось отменить маршрут.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title={data.documentTitle}
        description={`Маршрут ${shortId(data.id)} · ${data.documentType}`}
        actions={
          <>
            <Link className="button button--ghost" to="/workflows">
              К маршрутам
            </Link>
            {canCancel ? (
              <button
                className="button button--danger"
                type="button"
                onClick={() => setCancelOpen(true)}
              >
                Отменить маршрут
              </button>
            ) : null}
          </>
        }
      />

      <section className="ledger-strip ledger-strip--compact">
        <div className="ledger-strip__item">
          <span>Статус</span>
          <strong className="ledger-strip__text">
            <StatusBadge tone={workflowStatusTone(data.status)}>
              {workflowStatusLabel(data.status)}
            </StatusBadge>
          </strong>
        </div>
        <div className="ledger-strip__item">
          <span>Запущен</span>
          <strong className="ledger-strip__text">{formatDateTime(data.startedAt)}</strong>
        </div>
        <div className="ledger-strip__item">
          <span>Завершён</span>
          <strong className="ledger-strip__text">
            {data.completedAt ? formatDateTime(data.completedAt) : '—'}
          </strong>
        </div>
        <div className="ledger-strip__item">
          <span>Шагов</span>
          <strong>{data.steps.length}</strong>
        </div>
      </section>

      <div className="detail-grid detail-grid--wide">
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Ход маршрута</h2>
              <p>Последовательность шагов и их состояние.</p>
            </div>
            <Link className="text-link" to={`/documents/${data.documentId}`}>
              Документ
            </Link>
          </div>

          <ol className="step-timeline">
            {data.steps.map((step, index) => (
              <li
                key={`${step.order}-${step.name}`}
                className={`step-timeline__item step-timeline__item--${stepStatusTone(step.status)}`}
              >
                <span className="step-timeline__index">{index + 1}</span>
                <div className="step-timeline__body">
                  <div className="step-timeline__title">
                    <strong>{step.name}</strong>
                    <StatusBadge tone={stepStatusTone(step.status)}>
                      {stepStatusLabel(step.status)}
                    </StatusBadge>
                  </div>
                  <span>
                    {stepKindLabel(step.kind)}
                    {step.assigneeUserId ? ` · ${nameOf(step.assigneeUserId)}` : ''}
                    {step.assigneeRoleCode ? ` · ${step.assigneeRoleCode}` : ''}
                  </span>
                  <div className="step-timeline__dates">
                    {step.activatedAt ? (
                      <span>Активирован {formatDateTime(step.activatedAt)}</span>
                    ) : null}
                    {step.dueAt ? <span>Срок {formatDateTime(step.dueAt)}</span> : null}
                    {step.completedAt ? (
                      <span>Завершён {formatDateTime(step.completedAt)}</span>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Задачи</h2>
              <p>Кому и что предстоит сделать.</p>
            </div>
          </div>

          {data.tasks.length === 0 ? (
            <div className="inline-empty">
              <strong>Задач нет.</strong>
              <p>Они появятся, когда маршрут дойдёт до активного шага.</p>
            </div>
          ) : (
            <div className="task-list">
              {data.tasks.map((task) => (
                <Link key={task.id} className="task-row" to={`/tasks/${task.id}`}>
                  <div className="task-row__mark" aria-hidden="true" />
                  <div className="task-row__body">
                    <strong>{task.stepName}</strong>
                    <span>
                      Шаг {stepNumber(task.stepOrder)} · исполнитель {nameOf(task.assigneeUserId)}
                    </span>
                  </div>
                  <div className="task-row__meta">
                    <StatusBadge tone={taskStatusTone(task.status)}>
                      {taskStatusLabel(task.status)}
                    </StatusBadge>
                    <span>{task.dueAt ? formatDateTime(task.dueAt) : 'без срока'}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="surface">
        <div className="section-heading">
          <div>
            <h2>Обсуждение</h2>
            <p>Комментарии к маршруту видят участники.</p>
          </div>
        </div>

        {data.comments.length === 0 ? (
          <div className="inline-empty">
            <strong>Комментариев нет.</strong>
            <p>Оставьте первое уточнение или решение.</p>
          </div>
        ) : (
          <div className="comment-list">
            {data.comments.map((item) => (
              <article key={item.id} className="comment">
                <header>
                  <strong>{nameOf(item.authorUserId)}</strong>
                  <span>{formatDateTime(item.createdAt)}</span>
                </header>
                {item.workflowStepId && commentSteps.has(item.workflowStepId) && (
                  <span className="muted">{commentSteps.get(item.workflowStepId)}</span>
                )}
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        )}

        <form className="comment-form" onSubmit={addComment}>
          {commentSteps.size > 0 && (
            <label className="field">
              <span>К чему относится комментарий</span>
              <select value={commentStepId} onChange={(event) => setCommentStepId(event.target.value)}>
                <option value="">К маршруту</option>
                {[...commentSteps].map(([id, name]) => <option value={id} key={id}>{name}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Новый комментарий</span>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              placeholder="Коротко по делу"
            />
          </label>
          <button className="button button--primary" disabled={busy || !comment.trim()}>
            Добавить комментарий
          </button>
        </form>
      </section>

      {cancelOpen ? (
        <Modal title="Отменить маршрут" onClose={() => setCancelOpen(false)}>
          <div className="form-stack">
            <p className="modal-copy">
              Маршрут остановится, а документ получит статус «Отменён».
            </p>
            <label className="field">
              <span>Причина</span>
              <textarea
                value={cancelComment}
                onChange={(event) => setCancelComment(event.target.value)}
                rows={3}
              />
            </label>
            <div className="form-actions">
              <button
                className="button button--ghost"
                type="button"
                onClick={() => setCancelOpen(false)}
              >
                Оставить
              </button>
              <button
                className="button button--danger"
                type="button"
                onClick={() => void cancelWorkflow()}
                disabled={busy}
              >
                {busy ? 'Отменяем…' : 'Отменить маршрут'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
