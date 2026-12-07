import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { subscriptionsApi, type Subscription } from '../api/subscriptions';
import { useSubscription } from '../auth/SubscriptionContext';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { formatDate } from '../utils/format';

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 120000;

type PaymentPhase =
  | 'loading'
  | 'active'
  | 'pending'
  | 'cancelled'
  | 'expired'
  | 'none'
  | 'error';

function isActiveSubscription(subscription: Subscription) {
  return (
    subscription.status === 0 &&
    (!subscription.expiresAt ||
      new Date(subscription.expiresAt).getTime() > Date.now())
  );
}

export function PaymentResultPage() {
  const { reload: reloadSubscription } = useSubscription();
  const [phase, setPhase] = useState<PaymentPhase>('loading');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const startedAt = useRef(Date.now());

  const load = useCallback(async (): Promise<boolean> => {
    try {
      const subscriptions = await subscriptionsApi.listMine();
      setError(null);

      const active = subscriptions.find(isActiveSubscription);

      if (active) {
        setExpiresAt(active.expiresAt);
        setPhase('active');
        return false;
      }

      if (subscriptions.some((subscription) => subscription.status === 2)) {
        setPhase('pending');
        return true;
      }

      if (subscriptions.some((subscription) => subscription.status === 3)) {
        setPhase('cancelled');
        return false;
      }

      if (subscriptions.some((subscription) => subscription.status === 1)) {
        setPhase('expired');
        return false;
      }

      setPhase('none');
      return false;
    } catch (loadError) {
      setError(loadError);
      setPhase('error');
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    startedAt.current = Date.now();
    setTimedOut(false);
    setPhase('loading');
    setError(null);

    async function tick() {
      const keepPolling = await load();

      if (cancelled) {
        return;
      }

      if (keepPolling && Date.now() - startedAt.current < POLL_TIMEOUT_MS) {
        timer = window.setTimeout(tick, POLL_INTERVAL_MS);
      } else if (keepPolling) {
        setTimedOut(true);
      }
    }

    void tick();

    return () => {
      cancelled = true;

      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [attempt, load]);

  useEffect(() => {
    if (phase === 'active') {
      void reloadSubscription();
    }
  }, [phase, reloadSubscription]);

  function retry() {
    setAttempt((value) => value + 1);
  }

  return (
    <div className="page payment-result-page">
      <PageHeader
        title="Оплата подписки"
        description="Проверяем, подтвердила ли YooKassa платёж."
      />

      <section className="surface payment-result" aria-live="polite">
        {phase === 'loading' && <Spinner label="Проверяем статус оплаты" />}

        {phase === 'error' && <ErrorState error={error} onRetry={retry} />}

        {phase === 'active' && (
          <>
            <StatusBadge tone="success">Оплата прошла</StatusBadge>
            <h2>Подписка активна</h2>
            <p className="muted">
              {expiresAt
                ? `Подписка действует до ${formatDate(expiresAt)}.`
                : 'Подписка активирована.'}
            </p>
            <div className="payment-result__actions">
              <Link className="button button--primary" to="/documents">
                Перейти к документам
              </Link>
              <Link className="button button--ghost" to="/subscriptions">
                Моя подписка
              </Link>
            </div>
          </>
        )}

        {phase === 'pending' && (
          <>
            <StatusBadge tone="warning">Ожидает подтверждения</StatusBadge>
            <h2>Оплата обрабатывается</h2>
            <p className="muted">
              Обычно подтверждение занимает несколько секунд. Эта страница
              обновится автоматически.
            </p>
            {timedOut && (
              <p className="field-hint">
                Подтверждение занимает больше времени. Подписка активируется
                автоматически, когда YooKassa пришлёт уведомление, — можно
                проверить позже.
              </p>
            )}
            <div className="payment-result__actions">
              <button
                type="button"
                className="button button--primary"
                onClick={retry}
              >
                Проверить снова
              </button>
              <Link className="button button--ghost" to="/subscriptions">
                К подписке
              </Link>
            </div>
          </>
        )}

        {phase === 'cancelled' && (
          <>
            <StatusBadge tone="danger">Платёж не завершён</StatusBadge>
            <h2>Оплата отменена</h2>
            <p className="muted">
              Деньги не списаны. Можно выбрать тариф и попробовать снова.
            </p>
            <div className="payment-result__actions">
              <Link className="button button--primary" to="/subscriptions">
                Выбрать тариф
              </Link>
              <Link className="button button--ghost" to="/">
                На главную
              </Link>
            </div>
          </>
        )}

        {phase === 'expired' && (
          <>
            <StatusBadge tone="neutral">Подписка истекла</StatusBadge>
            <h2>Срок подписки закончился</h2>
            <p className="muted">
              Оформите новую подписку, чтобы продолжить работу.
            </p>
            <div className="payment-result__actions">
              <Link className="button button--primary" to="/subscriptions">
                Продлить подписку
              </Link>
              <Link className="button button--ghost" to="/">
                На главную
              </Link>
            </div>
          </>
        )}

        {phase === 'none' && (
          <>
            <StatusBadge tone="neutral">Платёж не найден</StatusBadge>
            <h2>Подписка пока не оформлена</h2>
            <p className="muted">
              Если вы только что оплатили, подождите немного и обновите
              страницу.
            </p>
            <div className="payment-result__actions">
              <button
                type="button"
                className="button button--primary"
                onClick={retry}
              >
                Проверить снова
              </button>
              <Link className="button button--ghost" to="/subscriptions">
                К подписке
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
