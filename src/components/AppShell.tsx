import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { initials, roleLabel, shortId } from '../utils/format';
import {
  DashboardIcon,
  DocumentIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  TaskIcon,
  UserIcon,
  WorkflowIcon,
} from './Icons';

const baseNavItems = [
  { to: '/', label: 'Обзор', icon: DashboardIcon, end: true },
  { to: '/documents', label: 'Документы', icon: DocumentIcon },
  { to: '/workflows', label: 'Маршруты', icon: WorkflowIcon },
  { to: '/tasks', label: 'Мои задачи', icon: TaskIcon },
  { to: '/profile', label: 'Мои контакты', icon: UserIcon },
];

export function AppShell() {
  const { user, logout, hasRole } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const navItems = hasRole('Admin', 'Owner')
    ? [...baseNavItems, { to: '/admin', label: 'Настройки', icon: SettingsIcon }]
    : baseNavItems;

  const userName = user
    ? [user.email.split('@')[0]].filter(Boolean).join(' ')
    : 'Пользователь';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>

      <button
        className="mobile-menu-button"
        type="button"
        onClick={() => setMenuOpen((value) => !value)}
        aria-label="Открыть меню"
        aria-expanded={menuOpen}
      >
        <MenuIcon />
      </button>

      <aside className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <span className="brand-mark">DF</span>
          <div>
            <strong>DocFlow</strong>
            <span>реестр документов</span>
          </div>
        </div>

        <nav className="sidebar__nav" aria-label="Основная навигация">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'nav-link--active' : ''}`
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar__note">
          <span className="sidebar__note-rule" aria-hidden="true" />
          <p>
            Один документ — один след. Все решения, подписи и комментарии
            остаются в маршруте.
          </p>
        </div>

        <div className="sidebar__user">
          <div className="avatar">{initials(userName, user?.email)}</div>
          <div className="sidebar__user-copy">
            <strong>{user?.email ?? 'Гость'}</strong>
            <span>
              {user ? roleLabel(user.role) : '—'} · {shortId(user?.tenantId)}
            </span>
          </div>
          <button
            className="icon-button icon-button--light"
            type="button"
            onClick={() => void logout()}
            aria-label="Выйти"
            title="Выйти"
          >
            <LogOutIcon size={18} />
          </button>
        </div>
      </aside>

      {menuOpen ? (
        <button
          className="sidebar-scrim"
          type="button"
          aria-label="Закрыть меню"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <main className="main" id="main-content">
        <Outlet />
      </main>
    </div>
  );
}
