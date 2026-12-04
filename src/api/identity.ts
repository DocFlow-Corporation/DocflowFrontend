import { config } from '../config';
import { apiRequest } from './client';
import type {
  AcceptInviteRequest,
  AdminUser,
  AuthResponse,
  CreateTenantUserRequest,
  InvitationPreview,
  LoginRequest,
  MeResponse,
  RegisterTenantRequest,
} from './types';

export const identityApi = {
  login(input: LoginRequest) {
    return apiRequest<AuthResponse>(config.identityApiUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: input,
      anonymous: true,
    });
  },

  register(input: RegisterTenantRequest) {
    return apiRequest<AuthResponse>(
      config.identityApiUrl,
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: input,
        anonymous: true,
      },
    );
  },

  refresh(refreshToken: string) {
    return apiRequest<AuthResponse>(
      config.identityApiUrl,
      '/api/v1/auth/refresh',
      {
        method: 'POST',
        body: { refreshToken },
        anonymous: true,
        retryOnUnauthorized: false,
      },
    );
  },

  logout(refreshToken: string) {
    return apiRequest<void>(config.identityApiUrl, '/api/v1/auth/logout', {
      method: 'POST',
      body: { refreshToken },
      anonymous: true,
      retryOnUnauthorized: false,
    });
  },

  me() {
    return apiRequest<MeResponse>(config.identityApiUrl, '/api/v1/auth/me', {
      retryOnUnauthorized: false,
    });
  },

  getInvitation(token: string) {
    return apiRequest<InvitationPreview>(
      config.identityApiUrl,
      `/api/v1/auth/invitations/${encodeURIComponent(token)}`,
      { anonymous: true },
    );
  },

  acceptInvitation(input: AcceptInviteRequest) {
    return apiRequest<AuthResponse>(
      config.identityApiUrl,
      '/api/v1/auth/invitations/accept',
      {
        method: 'POST',
        body: input,
        anonymous: true,
      },
    );
  },

  listTenantUsers(tenantId: string) {
    return apiRequest<AdminUser[]>(
      config.identityApiUrl,
      `/api/v1/admin/tenants/${tenantId}/users`,
    );
  },

  createTenantUser(tenantId: string, input: CreateTenantUserRequest) {
    return apiRequest<AdminUser>(
      config.identityApiUrl,
      `/api/v1/admin/tenants/${tenantId}/users`,
      { method: 'POST', body: input },
    );
  },
};
