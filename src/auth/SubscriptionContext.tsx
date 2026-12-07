import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  subscriptionsApi,
  type TenantSubscriptionStatus,
} from '../api/subscriptions';
import { useAuth } from './AuthContext';

const REFRESH_INTERVAL_MS = 60000;

interface SubscriptionContextValue {
  status: TenantSubscriptionStatus | null;
  loading: boolean;
  error: unknown;
  hasActive: boolean;
  reload: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const [status, setStatus] = useState<TenantSubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    if (authStatus !== 'authenticated' || !user) {
      setStatus(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const result = await subscriptionsApi.getStatus();
      setStatus(result);
      setError(null);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }, [authStatus, user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      return;
    }

    const timer = window.setInterval(() => {
      void reload();
    }, REFRESH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [authStatus, reload]);

  const value = useMemo(
    () => ({
      status,
      loading,
      error,
      hasActive: status?.hasActive === true,
      reload,
    }),
    [status, loading, error, reload],
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);

  if (!context) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }

  return context;
}
