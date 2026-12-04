import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { FullPageLoader } from './Spinner';
import { EmptyState } from './EmptyState';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <FullPageLoader />;
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { hasRole } = useAuth();

  if (!hasRole('Admin', 'Owner')) {
    return (
      <EmptyState
        title="Нет доступа к настройкам"
        description="Раздел доступен администраторам и владельцам компании."
      />
    );
  }

  return <>{children}</>;
}
