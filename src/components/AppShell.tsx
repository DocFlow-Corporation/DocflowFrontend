import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { initials } from '../utils/format';
import { BrandMark } from './BrandMark';
import { SubscriptionGate } from './SubscriptionGate';
import {
  CheckIcon,
  DashboardIcon,
  DocumentIcon,
  LogOutIcon,
  SettingsIcon,
  TaskIcon,
  WorkflowIcon,
} from './Icons';

const baseNavItems = [
  { to: '/', label: 'Мой кабинет', icon: DashboardIcon, end: true },
  { to: '/documents', label: 'Документы', icon: DocumentIcon },
  { to: '/tasks', label: 'Задачи', icon: TaskIcon },
  { to: '/workflows', label: 'Маршруты', icon: WorkflowIcon },
  { to: '/subscriptions', label: 'Подписка', icon: CheckIcon },
];

export function AppShell() {
  const { user, logout, hasRole } = useAuth();
  const navItems = hasRole('Admin', 'Owner')
    ? [...baseNavItems, { to: '/admin', label: 'Настройки', icon: SettingsIcon }]
    : baseNavItems;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <header className="app-header">
        <div className="app-header__inner">
          <Link className="app-header__brand" to="/">
            <BrandMark />
            <span>DocFlow<small>Документооборот</small></span>
          </Link>

          <nav className="app-header__nav" aria-label="Основная навигация">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className="app-nav-link">
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="workspace-note"><span className="workspace-note__dot" />Рабочее пространство<p>Документы и решения вашей команды</p></div>

          <div className="app-header__account">
            <NavLink className="app-profile-link" to="/profile" aria-label="Профиль и контакты" title={user?.email}>
              <span className="avatar">{initials('', user?.email)}</span>
              <span className="app-profile-link__name">{user?.email}</span>
            </NavLink>
            <button type="button" className="icon-button" onClick={() => void logout()} aria-label="Выйти" title="Выйти">
              <LogOutIcon size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="main" id="main-content">
        <div className="workspace-topbar"><span>Электронный документооборот</span><Link to="/profile">Мой профиль</Link></div>
        <SubscriptionGate>
          <Outlet />
        </SubscriptionGate>
      </main>
    </div>
  );
}
