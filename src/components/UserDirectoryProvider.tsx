import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { identityApi } from '../api/identity';
import type { DirectoryUser } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useApiData } from '../hooks/useApiData';

interface UserDirectoryValue {
  users: DirectoryUser[];
  loading: boolean;
  nameOf: (userId?: string | null) => string;
}

const UserDirectoryContext = createContext<UserDirectoryValue | null>(null);

function displayName(user: DirectoryUser) {
  return (
    user.displayName?.trim() ||
    [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
    user.email
  );
}

export function UserDirectoryProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();

  const { data, loading } = useApiData<DirectoryUser[]>(
    () =>
      status === 'authenticated' && user
        ? identityApi.searchUsers('', 200, true)
        : Promise.resolve([]),
    [status, user?.tenantId],
  );

  const users = data ?? [];

  const byId = useMemo(
    () => new Map(users.map((item) => [item.id, item])),
    [users],
  );

  const nameOf = useCallback(
    (userId?: string | null) => {
      if (!userId) return '—';

      const found = byId.get(userId);

      return found ? displayName(found) : 'Сотрудник недоступен';
    },
    [byId],
  );

  const value = useMemo(
    () => ({ users, loading, nameOf }),
    [loading, nameOf, users],
  );

  return (
    <UserDirectoryContext.Provider value={value}>
      {children}
    </UserDirectoryContext.Provider>
  );
}

export function useUserDirectory() {
  const value = useContext(UserDirectoryContext);

  if (!value) {
    throw new Error('useUserDirectory must be used within UserDirectoryProvider.');
  }

  return value;
}
