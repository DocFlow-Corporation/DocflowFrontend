import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { workflowApi } from '../api/workflow';
import type {
  SignatureRequestResult,
  WorkflowTaskDetails,
} from '../api/types';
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
  decisionTypeLabel,
  formatDateTime,
  shortId,
  signaturePurposeLabel,
  stepKindLabel,
  stepStatusLabel,
  stepStatusTone,
  taskStatusLabel,
  taskStatusTone,
  workflowStatusLabel,
} from '../utils/format';

type DialogType = 'approve' | 'reject' | null;

export function TaskDetailPage() {
  const { taskId = '' } = useParams();
  const { pushToast } = useToast();
  const { nameOf } = useUserDirectory();
  const [dialog, setDialog] = useState<DialogType>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [signatureRequest, setSignatureRequest] =
    useState<SignatureRequestResult | null>(null);
  const [code, setCode] = useState('');
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (signatureRequest?.taskId === taskId) codeInput.current?.focus();
  }, [signatureRequest, taskId]);

  const { data, loading, error, reload } = useApiData<WorkflowTaskDetails>(
    () => workflowApi.getTask(taskId),
    [taskId],
  );

  if (loading) return <Spinner label="Открываем задачу" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const task = data;
  const currentRequest = signatureRequest?.taskId === task.id ? signatureRequest : null;
  const signatureRequestId = currentRequest?.signatureRequestId ?? task.step.signatureRequestId;

  async function approve() {
    setBusy(true);

    try {
      await workflowApi.approveTask(task.id, comment.trim() || undefined);
      setDialog(null);
      setComment('');
      pushToast('Задача согласована.', 'success');
      reload();
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось согласовать задачу.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!comment.trim()) return;
    setBusy(true);

    try {
      await workflowApi.rejectTask(task.id, comment.trim());
      setDialog(null);
      setComment('');
      pushToast('Задача отклонена.', 'success');
      reload();
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось отклонить задачу.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestSignature() {
    setBusy(true);

    try {
      const result = await workflowApi.requestSignature(task.id, 0);
      setCode('');
      setSignatureRequest(result);
      pushToast(`Код отправлен: ${result.maskedRecipient}`, 'success');
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось запросить код подписи.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmSignature(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signatureRequestId || !task.actions.canSign) return;
    setBusy(true);

    try {
      await workflowApi.confirmSignature(
        task.id,
        signatureRequestId,
        code.trim(),
      );
      setSignatureRequest(null);
      setCode('');
      pushToast('Документ подписан.', 'success');
      reload();
    } catch (actionError) {
      pushToast(
        actionError instanceof ApiError
          ? actionError.message
          : 'Не удалось подтвердить подпись.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title={data.step.name}
        description={`${data.documentTitle} · ${stepKindLabel(data.step.kind)}`}
        actions={
          <>
            <Link className="button button--ghost" to="/tasks">
              К задачам
            </Link>
            {data.actions.canApprove ? (
              <button
                className="button button--primary"
                type="button"
                onClick={() => {
                  setDialog('approve');
                  setComment('');
                }}
              >
                Согласовать
              </button>
            ) : null}
            {data.actions.canReject ? (
              <button
                className="button button--danger"
                type="button"
                onClick={() => {
                  setDialog('reject');
                  setComment('');
                }}
              >
                Отклонить
              </button>
            ) : null}
            {data.actions.canSign ? (
              <button
                className="button button--primary"
                type="button"
                onClick={() => void requestSignature()}
                disabled={busy}
              >
                {signatureRequestId ? 'Отправить новый код' : 'Запросить код подписи'}
              </button>
            ) : null}
          </>
        }
      />

      <section className="ledger-strip ledger-strip--compact">
        <div className="ledger-strip__item">
          <span>Статус задачи</span>
          <strong className="ledger-strip__text">
            <StatusBadge tone={taskStatusTone(data.status)}>
              {taskStatusLabel(data.status)}
            </StatusBadge>
          </strong>
        </div>
        <div className="ledger-strip__item">
          <span>Маршрут</span>
          <strong className="ledger-strip__text">
            <Link className="text-link" to={`/workflows/${data.workflowId}`}>
              {workflowStatusLabel(data.workflowStatus)}
            </Link>
          </strong>
        </div>
        <div className="ledger-strip__item">
          <span>Срок</span>
          <strong className="ledger-strip__text">
            {data.dueAt ? formatDateTime(data.dueAt) : 'без срока'}
          </strong>
        </div>
        <div className="ledger-strip__item">
          <span>Назначена</span>
          <strong className="ledger-strip__text">{formatDateTime(data.assignedAt)}</strong>
        </div>
      </section>

      <div className="detail-grid">
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Документ</h2>
              <p>Что именно нужно проверить или подписать.</p>
            </div>
            <Link className="text-link" to={`/documents/${data.documentId}`}>
              Открыть документ
            </Link>
          </div>

          <dl className="detail-list">
            <div>
              <dt>Название</dt>
              <dd>{data.documentTitle}</dd>
            </div>
            <div>
              <dt>Тип</dt>
              <dd>{data.documentType}</dd>
            </div>
            <div>
              <dt>Версия</dt>
              <dd>{shortId(data.documentVersionId)}</dd>
            </div>
            <div>
              <dt>Владелец</dt>
              <dd>{nameOf(data.documentOwnerUserId)}</dd>
            </div>
            <div>
              <dt>Шаг</dt>
              <dd>
                {stepStatusLabel(data.step.status)}
                {' · '}
                <StatusBadge tone={stepStatusTone(data.step.status)}>
                  {stepKindLabel(data.step.kind)}
                </StatusBadge>
              </dd>
            </div>
            <div>
              <dt>Подпись</dt>
              <dd>{signaturePurposeLabel(data.signaturePurpose)}</dd>
            </div>
            {data.step.signatureActId && (
              <div>
                <dt>Акт подписи</dt>
                <dd><code>{data.step.signatureActId}</code></dd>
              </div>
            )}
            <div>
              <dt>Обсуждение</dt>
              <dd><Link className="text-link" to={`/workflows/${data.workflowId}`}>Комментарии к маршруту</Link></dd>
            </div>
          </dl>
        </section>

        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Решения</h2>
              <p>История по этой задаче.</p>
            </div>
          </div>

          {data.decisions.length === 0 ? (
            <div className="inline-empty">
              <strong>Решений ещё нет.</strong>
              <p>Они появятся после согласования или отклонения.</p>
            </div>
          ) : (
            <div className="decision-list">
              {data.decisions.map((decision) => (
                <article key={decision.id} className="decision">
                  <header>
                    <strong>{decisionTypeLabel(decision.type)}</strong>
                    <span>{formatDateTime(decision.createdAt)}</span>
                  </header>
                  <p>{decision.comment || 'Без комментария'}</p>
                  <span className="muted">{nameOf(decision.userId)}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {data.actions.canSign && signatureRequestId ? (
        <section className="surface signature-panel">
          <div className="section-heading">
            <div>
              <h2>Подтверждение подписи</h2>
              <p>{currentRequest
                ? `Код отправлен на ${currentRequest.maskedRecipient}. Действует до ${formatDateTime(currentRequest.expiresAt)}.`
                : 'Введите код из письма или запросите новый.'}</p>
            </div>
          </div>

          <form className="signature-form" onSubmit={confirmSignature}>
            <label className="field">
              <span>Код из сообщения</span>
              <input
                ref={codeInput}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
              />
            </label>
            <button className="button button--primary" disabled={busy || !code.trim()}>
              {busy ? 'Проверяем…' : 'Подписать документ'}
            </button>
          </form>
        </section>
      ) : null}

      <section className="surface surface--flush">
        <div className="section-heading section-heading--padded">
          <div>
            <h2>Документ</h2>
            <p>Проверьте PDF перед согласованием или подписанием.</p>
          </div>
        </div>
        <div className="pdf-preview-wrap">
          <PdfPreview
            documentId={data.documentId}
            versionId={data.documentVersionId}
          />
        </div>
      </section>

      {dialog ? (
        <Modal
          title={dialog === 'approve' ? 'Согласовать задачу' : 'Отклонить задачу'}
          onClose={() => setDialog(null)}
        >
          <div className="form-stack">
            <p className="modal-copy">
              {dialog === 'approve'
                ? 'Комментарий не обязателен, но помогает следующему участнику.'
                : 'Опишите, что нужно исправить. Комментарий обязателен.'}
            </p>
            <label className="field">
              <span>Комментарий</span>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={4}
                required={dialog === 'reject'}
              />
            </label>
            <div className="form-actions">
              <button
                className="button button--ghost"
                type="button"
                onClick={() => setDialog(null)}
              >
                Отмена
              </button>
              <button
                className={`button ${dialog === 'approve' ? 'button--primary' : 'button--danger'}`}
                type="button"
                onClick={() => void (dialog === 'approve' ? approve() : reject())}
                disabled={busy || (dialog === 'reject' && !comment.trim())}
              >
                {busy
                  ? 'Сохраняем…'
                  : dialog === 'approve'
                    ? 'Согласовать'
                    : 'Отклонить'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
