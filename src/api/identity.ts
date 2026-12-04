import { config } from '../config';
import { apiRequest } from './client';
import type {
  AcceptInviteRequest,
  AdminUser,
  AuthResponse,
  BatchImportUsersRequest,
  BatchImportUsersResponse,
  CreateTenantUserRequest,
  InvitationPreview,
  LoginRequest,
  MeResponse,
  RegisterTenantRequest,
  SelfRegisterRequest,
  SelfRegisterResponse,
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

  selfRegister(input: SelfRegisterRequest) {
    return apiRequest<SelfRegisterResponse>(
      config.identityApiUrl,
      '/api/v1/auth/self-register',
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

  importUsers(tenantId: string, input: BatchImportUsersRequest) {
    return apiRequest<BatchImportUsersResponse>(
      config.identityApiUrl,
      `/api/v1/admin/tenants/${tenantId}/users/import`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: input,
      },
    );
  },

  getImport(tenantId: string, importId: string) {
    return apiRequest<BatchImportUsersResponse>(
      config.identityApiUrl,
      `/api/v1/admin/tenants/${tenantId}/imports/${importId}`,
    );
  },
};
