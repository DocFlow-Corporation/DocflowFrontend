import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AUTH_EXPIRED_EVENT } from '../api/client';
import { identityApi } from '../api/identity';
import type {
  AcceptInviteRequest,
  AuthResponse,
  LoginRequest,
  MeResponse,
  RegisterTenantRequest,
} from '../api/types';
import { tokenStore } from './tokenStore';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: AuthStatus;
  user: MeResponse | null;
  login: (input: LoginRequest) => Promise<void>;
  register: (input: RegisterTenantRequest) => Promise<void>;
  acceptInvite: (input: AcceptInviteRequest) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (...roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function userFromAuth(auth: AuthResponse): MeResponse {
  return {
    userId: auth.userId,
    tenantId: auth.tenantId,
    email: auth.email,
    role: auth.role,
    roles: auth.role ? [auth.role] : [],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<MeResponse | null>(null);

  const completeAuth = useCallback(async (auth: AuthResponse) => {
    tokenStore.set(auth);

    try {
      const me = await identityApi.me();
      setUser(me);
    } catch {
      setUser(userFromAuth(auth));
    }

    setStatus('authenticated');
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!tokenStore.accessToken && !tokenStore.refreshToken) {
        if (!cancelled) setStatus('anonymous');
        return;
      }

      try {
        const me = await identityApi.me();
        if (!cancelled) {
          setUser(me);
          setStatus('authenticated');
        }
        return;
      } catch {
        // Access token may be expired; try refresh before giving up.
      }

      const refreshToken = tokenStore.refreshToken;

      if (!refreshToken) {
        tokenStore.clear();
        if (!cancelled) setStatus('anonymous');
        return;
      }

      try {
        const auth = await identityApi.refresh(refreshToken);
        tokenStore.set(auth);

        try {
          const me = await identityApi.me();
          if (!cancelled) setUser(me);
        } catch {
          if (!cancelled) setUser(userFromAuth(auth));
        }

        if (!cancelled) setStatus('authenticated');
      } catch {
        tokenStore.clear();
        if (!cancelled) {
          setUser(null);
          setStatus('anonymous');
        }
      }
    }

    void boot();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleExpired() {
      setUser(null);
      setStatus('anonymous');
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const login = useCallback(
    async (input: LoginRequest) => {
      const auth = await identityApi.login(input);
      await completeAuth(auth);
    },
    [completeAuth],
  );

  const register = useCallback(
    async (input: RegisterTenantRequest) => {
      const auth = await identityApi.register(input);
      await completeAuth(auth);
    },
    [completeAuth],
  );

  const acceptInvite = useCallback(
    async (input: AcceptInviteRequest) => {
      const auth = await identityApi.acceptInvitation(input);
      await completeAuth(auth);
    },
    [completeAuth],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.refreshToken;

    if (refreshToken) {
      try {
        await identityApi.logout(refreshToken);
      } catch {
        // Local logout is still valid if the server call fails.
      }
    }

    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const hasRole = useCallback(
    (...roles: string[]) =>
      roles.length === 0 ||
      roles.some((role) =>
        user?.roles.some(
          (userRole) => userRole.toLowerCase() === role.toLowerCase(),
        ),
      ),
    [user],
  );

  const value = useMemo(
    () => ({ status, user, login, register, acceptInvite, logout, hasRole }),
    [status, user, login, register, acceptInvite, logout, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }

  return value;
}
