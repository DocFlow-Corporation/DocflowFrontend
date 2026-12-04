import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Link className="auth-brand" to="/login">
          <span className="brand-mark brand-mark--large">DF</span>
          <span>
            <strong>DocFlow</strong>
            <small>реестр документов</small>
          </span>
        </Link>

        <div className="auth-aside__copy">
          <p className="auth-aside__quote">
            «Документ живёт не в папке, а в цепочке решений.»
          </p>
          <p>
            DocFlow собирает заявления, приказы и согласования в один
            прослеживаемый маршрут — от черновика до подписи.
          </p>
        </div>

        <div className="auth-aside__ledger" aria-hidden="true">
          <span>Черновик</span>
          <span>Согласование</span>
          <span>Подпись</span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-panel">
          <header className="auth-panel__header">
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer ? <footer className="auth-panel__footer">{footer}</footer> : null}
        </div>
      </main>
    </div>
  );
}
