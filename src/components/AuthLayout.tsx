import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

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
          <BrandMark />
          <span>
            <strong>DocFlow</strong>
            <small>Электронный документооборот</small>
          </span>
        </Link>

        <div className="auth-aside__copy">
          <h2 className="auth-aside__quote">Каждое решение.<br />На своём месте.</h2>
          <p>
            Создавайте документы, согласовывайте с коллегами
            и подписывайте в одном рабочем пространстве.
          </p>
        </div>

        <div className="auth-route" aria-hidden="true">
          <div className="auth-route__document"><span className="auth-route__file">Д</span><div><strong>Документ готов к работе</strong><span>Один маршрут от идеи до подписи</span></div></div>
          <div className="auth-route__steps"><span><i />Создание</span><span><i />Согласование</span><span><i />Подписание</span></div>
        </div>
        <p className="auth-aside__footer">DocFlow · Рабочее пространство вашей команды</p>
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
