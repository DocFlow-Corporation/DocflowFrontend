import type { AuthResponse } from '../api/types';

const ACCESS_TOKEN_KEY = 'docflow.accessToken';
const REFRESH_TOKEN_KEY = 'docflow.refreshToken';
const TENANT_ID_KEY = 'docflow.tenantId';
const EMAIL_KEY = 'docflow.email';

export const tokenStore = {
  get accessToken() {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  get refreshToken() {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  get tenantId() {
    return localStorage.getItem(TENANT_ID_KEY);
  },

  get email() {
    return localStorage.getItem(EMAIL_KEY);
  },

  set(auth: AuthResponse) {
    localStorage.setItem(ACCESS_TOKEN_KEY, auth.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, auth.refreshToken);
    localStorage.setItem(TENANT_ID_KEY, auth.tenantId);
    localStorage.setItem(EMAIL_KEY, auth.email);
  },

  clear() {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TENANT_ID_KEY);
    localStorage.removeItem(EMAIL_KEY);
  },
};
