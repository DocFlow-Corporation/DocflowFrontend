import { config } from '../config';
import { apiRequest } from './client';
import type {
  AcceptInviteRequest,
  AddContactRequest,
  AdminUser,
  AuthResponse,
  BatchImportUsersRequest,
  BatchImportUsersResponse,
  ContactVerificationRequestResult,
  CreateTenantUserRequest,
  DirectoryUser,
  InvitationPreview,
  LoginRequest,
  MeResponse,
  RegisterTenantRequest,
  SelfRegisterRequest,
  SelfRegisterResponse,
  UserContact,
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

  searchUsers(query = '', take = 100, includeInactive = false) {
    const params = new URLSearchParams();

    if (query.trim()) {
      params.set('query', query.trim());
    }

    params.set('take', String(take));

    if (includeInactive) {
      params.set('includeInactive', 'true');
    }

    return apiRequest<DirectoryUser[]>(
      config.identityApiUrl,
      `/api/v1/users?${params.toString()}`,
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

  getContacts(tenantId: string) {
    return apiRequest<UserContact[]>(
      config.identityApiUrl,
      `/api/v1/contacts?tenantId=${encodeURIComponent(tenantId)}`,
    );
  },

  addContact(input: AddContactRequest) {
    return apiRequest<UserContact>(config.identityApiUrl, '/api/v1/contacts', {
      method: 'POST',
      body: input,
    });
  },

  requestContactVerification(tenantId: string, contactId: string) {
    return apiRequest<ContactVerificationRequestResult>(
      config.identityApiUrl,
      `/api/v1/contacts/${contactId}/verification?tenantId=${encodeURIComponent(tenantId)}`,
      { method: 'POST' },
    );
  },

  verifyContact(tenantId: string, contactId: string, code: string) {
    return apiRequest<UserContact>(
      config.identityApiUrl,
      `/api/v1/contacts/${contactId}/verify`,
      {
        method: 'POST',
        body: { tenantId, code },
      },
    );
  },
};
