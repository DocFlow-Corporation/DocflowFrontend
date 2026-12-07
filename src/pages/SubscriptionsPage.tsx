import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import {
  subscriptionsApi,
  type Subscription,
  type SubscriptionPlan,
  type SubscriptionStatus,
} from '../api/subscriptions';
import { ErrorState } from '../components/ErrorState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../auth/AuthContext';
import { useApiData } from '../hooks/useApiData';
import { formatDate } from '../utils/format';

const subscriptionStatuses = {
  0: { label: 'Активна', tone: 'success' },
  1: { label: 'Истекла', tone: 'neutral' },
  2: { label: 'Ожидает оплаты', tone: 'warning' },
  3: { label: 'Отменена', tone: 'danger' },
} as const;

const planNames: Record<string, string> = {
  'Premium Monthly': 'Premium на месяц',
  'Premium Yearly': 'Premium на год',
};

function planName(plan: SubscriptionPlan) {
  return planNames[plan.name] ?? plan.name;
}

function formatPrice(price: number, currency = 'RUB') {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).format(price);
}

function getStatus(subscription: Subscription): SubscriptionStatus {
  if (subscription.status === 0 && subscription.expiresAt &&
      new Date(subscription.expiresAt).getTime() <= Date.now()) {
    return 1;
  }
  return subscription.status;
}

function paymentLink(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function SubscriptionsPage() {
  const { pushToast } = useToast();
  const { hasRole } = useAuth();
  const canBuy = hasRole('Admin', 'Owner');
  const plans = useApiData(() => subscriptionsApi.listPlans());
  const history = useApiData(() => subscriptionsApi.listMine());
  const [selected, setSelected] = useState<SubscriptionPlan | null>(null);
  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const pendingRequest = useRef(false);
  const purchaseKeys = useRef(new Map<string, string>());

  const { data: subscriptions, error: historyError, reload: reloadHistory } = history;
  const hasPending = subscriptions?.some((subscription) => subscription.status === 2) ?? false;
  const historyDenied = historyError instanceof ApiError && [401, 403].includes(historyError.status);
  const canPurchase = canBuy && subscriptions !== null && !historyError;
  const availablePlans = plans.data ?? [];

  useEffect(() => {
    if (!hasPending || historyError) return;

    const timer = window.setInterval(reloadHistory, 5000);
    return () => window.clearInterval(timer);
  }, [hasPending, historyError, reloadHistory]);

  function blockedForPlan(plan: SubscriptionPlan) {
    return subscriptions?.find((subscription) => {
      const status = getStatus(subscription);
      const existingPlan = availablePlans.find(({ id }) => id === subscription.planId);
      return (status === 0 || status === 2) &&
        (subscription.planId === plan.id || existingPlan?.type === plan.type);
    });
  }

  function closePurchase() {
    if (!pendingRequest.current) {
      setSelected(null);
      setPurchaseError('');
    }
  }

  async function buy(plan: SubscriptionPlan) {
    if (pendingRequest.current || !canPurchase || blockedForPlan(plan)) return;

    const key = purchaseKeys.current.get(plan.id) ?? crypto.randomUUID();
    purchaseKeys.current.set(plan.id, key);
    pendingRequest.current = true;
    setBuying(true);
    setPurchaseError('');

    try {
      const result = await subscriptionsApi.buy(plan.id, key);
      purchaseKeys.current.delete(plan.id);
      setSelected(null);
      reloadHistory();
      pushToast(
        result.confirmationUrl
          ? 'Заявка создана. Ссылка на оплату в истории подписок.'
          : 'Заявка создана. Ссылка на оплату появится в истории подписок.',
        'success',
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) reloadHistory();
      setPurchaseError(error instanceof ApiError ? error.message : 'Не удалось создать заявку.');
    } finally {
      pendingRequest.current = false;
      setBuying(false);
    }
  }

  return (
    <div className="page subscriptions-page">
      <PageHeader title="Подписка компании" />

      <section aria-labelledby="plans-heading">
        <div className="section-heading">
          <h2 id="plans-heading">Тарифы</h2>
        </div>
        {!canBuy && (
          <p className="field-hint">
            Оформить или продлить подписку может администратор компании.
          </p>
        )}
        {plans.loading && !plans.data && <Spinner label="Загружаем тарифы" />}
        {Boolean(plans.error) && <ErrorState error={plans.error} onRetry={plans.reload} />}
        {plans.data?.length === 0 && <p className="inline-empty">Тарифы пока недоступны.</p>}
        {availablePlans.length > 0 && (
          <div className="subscription-plans">
            {availablePlans.map((plan) => {
              const blocked = blockedForPlan(plan);
              return (
                <article className="surface subscription-plan" key={plan.id}>
                  <h3>{planName(plan)}</h3>
                  <p className="subscription-plan__price">{formatPrice(plan.price)}</p>
                  <p className="muted">Срок — {plan.durationDays} дн.</p>
                  {plan.description && <p>{plan.description}</p>}
                  <button
                    className="button button--primary"
                    type="button"
                    disabled={!canPurchase || Boolean(blocked)}
                    onClick={() => { setPurchaseError(''); setSelected(plan); }}
                  >
                    {blocked
                      ? (blocked.status === 2 ? 'Ожидает оплаты' : 'Подписка активна')
                      : canBuy ? 'Выбрать тариф' : 'Оформляет администратор'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface subscriptions-history" aria-labelledby="subscriptions-heading">
        <div className="section-heading">
          <h2 id="subscriptions-heading">Подписки компании</h2>
          <button type="button" className="text-button" onClick={reloadHistory} disabled={history.loading}>
            Обновить
          </button>
        </div>
        {history.loading && !subscriptions && <Spinner label="Загружаем подписки" />}
        {historyDenied ? (
          <p className="inline-empty" role="status">
            Сервис подписок пока не принимает вход DocFlow. История и оплата недоступны.
          </p>
        ) : Boolean(historyError) && (
          <ErrorState error={historyError} onRetry={reloadHistory} />
        )}

        {!historyError && subscriptions?.length === 0 && (
          <p className="inline-empty">У компании пока нет подписок.</p>
        )}
        {!historyError && subscriptions && subscriptions.length > 0 && (
          <ul className="subscription-history-list">
            {[...subscriptions].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map((subscription) => {
              const plan = availablePlans.find(({ id }) => id === subscription.planId);
              const status = getStatus(subscription);
              const statusInfo = subscriptionStatuses[status];
              const checkout = status === 2 ? paymentLink(subscription.confirmationUrl) : null;

              return (
                <li key={subscription.id} className="subscription-history-item">
                  <div>
                    <strong>{plan ? planName(plan) : 'Подписка'}</strong>
                    <p className="muted">
                      {formatPrice(subscription.price, subscription.currency)} · {subscription.expiresAt
                        ? `до ${formatDate(subscription.expiresAt)}`
                        : `создана ${formatDate(subscription.createdAt)}`}
                    </p>
                  </div>
                  <StatusBadge tone={statusInfo.tone}>{statusInfo.label}</StatusBadge>
                  {checkout ? (
                    <a className="button button--primary" href={checkout}>Перейти к оплате</a>
                  ) : status === 2 && (
                    <span className="field-hint">Готовим ссылку на оплату…</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selected && (
        <Modal title="Оформить подписку" onClose={closePurchase}>
          <div className="form-stack">
            <p>{planName(selected)} · {formatPrice(selected.price)} · {selected.durationDays} дн.</p>
            {purchaseError && <p className="form-error" role="alert">{purchaseError}</p>}
            {blockedForPlan(selected) && (
              <p className="field-hint">По этому типу тарифа уже есть подписка или заявка.</p>
            )}
            <div className="form-actions">
              <button type="button" className="button button--ghost" disabled={buying} onClick={closePurchase}>
                Отмена
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={buying || !canPurchase || Boolean(blockedForPlan(selected))}
                onClick={() => void buy(selected)}
              >
                {buying ? 'Создаём заявку…' : 'Создать заявку на оплату'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
