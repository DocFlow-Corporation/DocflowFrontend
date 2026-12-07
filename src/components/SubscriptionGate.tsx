import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSubscription } from '../auth/SubscriptionContext';
import { FullPageLoader } from './Spinner';

const openPaths = new Set([
  '/',
  '/subscriptions',
  '/profile',
  '/admin',
  '/payment-result',
]);

function isOpenPath(pathname: string) {
  if (openPaths.has(pathname)) {
    return true;
  }

  return pathname.startsWith('/admin/');
}

export function SubscriptionGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { loading, error, status } = useSubscription();

  if (isOpenPath(pathname)) {
    return <>{children}</>;
  }

  // Fail-open: если сервис подписок недоступен, не блокируем приложение.
  if (error) {
    return <>{children}</>;
  }

  if (loading && status === null) {
    return <FullPageLoader label="Проверяем подписку компании" />;
  }

  if (status !== null && !status.hasActive) {
    return (
      <div className="page subscription-required">
        <section className="surface subscription-required__card">
          <h1>Нужна подписка</h1>
          <p>Купите подписку, чтобы пользоваться нашим сервисом.</p>
          <p className="muted">
            Если вы сотрудник компании, попросите администратора оформить
            подписку.
          </p>
          <Link className="button button--primary" to="/subscriptions">
            Перейти к подписке
          </Link>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}
