export interface AuthResponse {
  userId: string;
  tenantId: string;
  email: string;
  role: string;
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface MeResponse {
  userId: string;
  tenantId: string;
  email: string;
  role: string;
  roles: string[];
}

export interface LoginRequest {
  tenantId?: string | null;
  email: string;
  password: string;
  termsVersionId?: string | null;
}

export interface RegisterTenantRequest {
  companyName: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  termsVersionId?: string | null;
}

export type InvitationStatus = 'Pending' | 'Consumed' | 'Revoked' | 'Expired';

export interface InvitationPreview {
  maskedEmail: string;
  tenantName: string;
  expiresAt: string;
  status: InvitationStatus;
  termsVersionId?: string | null;
  termsVersion?: string | null;
  requireTerms: boolean;
}

export interface AcceptInviteRequest {
  token: string;
  password: string;
  termsVersionId?: string | null;
}

export interface SelfRegisterRequest {
  email: string;
  displayName?: string | null;
}

export interface SelfRegisterResponse {
  status: string;
}

export type DuplicatePolicy = 'Skip' | 'Update' | 'Fail';
export type ImportJobStatus =
  | 'Queued'
  | 'Processing'
  | 'Completed'
  | 'CompletedWithErrors'
  | 'Failed';
export type ImportRowStatus =
  | 'Created'
  | 'Updated'
  | 'Unchanged'
  | 'Skipped'
  | 'Failed';
export type InvitationDispatchStatus =
  | 'NotCreated'
  | 'NotQueued'
  | 'Queued'
  | 'Failed';

export interface ImportUserItemRequest {
  externalId?: string | null;
  email: string;
  displayName?: string | null;
  roles?: string[] | null;
  department?: string | null;
  managerExternalId?: string | null;
  phone?: string | null;
}

export interface BatchImportUsersRequest {
  atomic: boolean;
  sendInvites: boolean;
  duplicatePolicy: DuplicatePolicy;
  users: ImportUserItemRequest[];
}

export interface ImportRowResult {
  externalId?: string | null;
  userId?: string | null;
  invitationId?: string | null;
  email: string;
  status: ImportRowStatus;
  invitationStatus?: InvitationDispatchStatus | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface BatchImportUsersResponse {
  importId: string;
  status: ImportJobStatus;
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  results: ImportRowResult[];
}

export interface AdminUser {
  id: string;
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  departmentId?: string | null;
  managerUserId?: string | null;
  roles: string[];
  isActive: boolean;
  emailVerifiedAt?: string | null;
  createdAt: string;
}

export interface DirectoryUser {
  id: string;
  tenantId: string;
  departmentId?: string | null;
  managerUserId?: string | null;
  email: string;
  displayName: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  roles: string[];
  isActive: boolean;
}

export interface CreateTenantUserRequest {
  email: string;
  temporaryPassword: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  departmentId?: string | null;
  managerUserId?: string | null;
  roles: string[];
}

export type ContactChannel = 'Email' | 'Phone' | 'Telegram' | 'Sms';

export interface UserContact {
  id: string;
  channel: ContactChannel;
  value: string;
  isPrimary: boolean;
  isVerified: boolean;
  verifiedAt?: string | null;
}

export interface AddContactRequest {
  tenantId: string;
  channel: ContactChannel;
  value: string;
  isPrimary: boolean;
}

export interface ContactVerificationRequestResult {
  expiresAt?: string | null;
  resendAvailableAt?: string | null;
  code?: string | null;
}

export type DocumentTemplateType =
  | 'PersonalData'
  | 'VacationRequest'
  | 'TerminationOrder';

export type DocumentStatus =
  | 'Draft'
  | 'OnSignature'
  | 'Rejected'
  | 'Signed'
  | 'Canceled';

export type S3FileStatus = 'Pending' | 'Processing' | 'Ready' | 'Failed';

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  status: DocumentStatus;
  createdAt: string;
  pdfStatus: S3FileStatus;
  pdfUrl?: string | null;
}

export interface DocumentSummary {
  id: string;
  name: string;
  tenantId: string;
  authorId: string;
  templateType: DocumentTemplateType;
  currentVersionId?: string | null;
  currentVersionNumber?: number | null;
  status?: DocumentStatus | null;
  pdfStatus?: S3FileStatus | null;
  pdfUrl?: string | null;
  versionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetails {
  id: string;
  name: string;
  tenantId: string;
  authorId: string;
  templateType: DocumentTemplateType;
  currentVersionId?: string | null;
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
  versions: DocumentVersion[];
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages?: number;
}

export interface WorkflowPagedResult<T> {
  items: T[];
  total: number;
  skip: number;
  take: number;
}

export interface CreateDocumentResult {
  documentId: string;
  versionId: string;
  versionNumber: number;
  pdfStatus: S3FileStatus;
}

export interface CreateDocumentRequest {
  name: string;
  documentTemplateType: DocumentTemplateType;
  content: Record<string, unknown>;
}

export type WorkflowInstanceStatus = 0 | 1 | 2 | 3 | 4;
export type WorkflowStepKind = 0 | 1 | 2 | 3;
export type WorkflowStepStatus = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type WorkflowTaskStatus = 0 | 1 | 2 | 3 | 4 | 5;
export type WorkflowDecisionType = 0 | 1 | 2 | 3;
export type WorkflowSignaturePurpose = 0 | 1 | 2;
export type DefinitionStatus = 0 | 1 | 2;

export interface WorkflowActions {
  canApprove: boolean;
  canReject: boolean;
  canSign: boolean;
  canComment: boolean;
}

export interface WorkflowStep {
  order: number;
  name: string;
  kind: WorkflowStepKind;
  status: WorkflowStepStatus;
  assigneeUserId?: string | null;
  assigneeRoleCode?: string | null;
  activatedAt?: string | null;
  dueAt?: string | null;
  completedAt?: string | null;
  signatureRequestId?: string | null;
  signatureActId?: string | null;
}

export interface WorkflowTaskSummary {
  id: string;
  stepId: string;
  stepOrder: number;
  stepName: string;
  assigneeUserId: string;
  status: WorkflowTaskStatus;
  assignedAt: string;
  dueAt?: string | null;
  completedAt?: string | null;
  signatureRequestId?: string | null;
  signatureActId?: string | null;
}

export interface WorkflowComment {
  id: string;
  workflowStepId?: string | null;
  authorUserId: string;
  text: string;
  createdAt: string;
}

export interface WorkflowListItem {
  id: string;
  documentId: string;
  documentVersionId: string;
  documentTitle: string;
  documentType: string;
  status: WorkflowInstanceStatus;
  currentStep?: WorkflowStep | null;
  startedAt: string;
  completedAt?: string | null;
}

export interface WorkflowDetails {
  id: string;
  documentId: string;
  documentVersionId: string;
  documentTitle: string;
  documentType: string;
  status: WorkflowInstanceStatus;
  startedAt: string;
  completedAt?: string | null;
  steps: WorkflowStep[];
  tasks: WorkflowTaskSummary[];
  comments: WorkflowComment[];
}

export interface StartWorkflowResult {
  workflowId: string;
  created: boolean;
  status: WorkflowInstanceStatus;
  currentStep?: WorkflowStep | null;
}

export interface WorkflowDashboardSummary {
  myActiveTasks: number;
  activeWorkflows: number;
  completedThisMonth: number;
  averageSigningHours?: number | null;
}

export interface WorkflowTaskListItem {
  id: string;
  workflowId: string;
  documentId: string;
  documentVersionId: string;
  documentTitle: string;
  documentType: string;
  stepName: string;
  stepKind: WorkflowStepKind;
  status: WorkflowTaskStatus;
  assignedAt: string;
  dueAt?: string | null;
  actions: WorkflowActions;
  signaturePurpose?: WorkflowSignaturePurpose | null;
}

export interface WorkflowDecision {
  id: string;
  userId: string;
  type: WorkflowDecisionType;
  comment?: string | null;
  createdAt: string;
}

export interface WorkflowTaskDetails {
  id: string;
  workflowId: string;
  documentId: string;
  documentVersionId: string;
  documentTitle: string;
  documentType: string;
  documentOwnerUserId: string;
  workflowStatus: WorkflowInstanceStatus;
  step: WorkflowStep;
  status: WorkflowTaskStatus;
  assignedAt: string;
  dueAt?: string | null;
  completedAt?: string | null;
  actions: WorkflowActions;
  signaturePurpose?: WorkflowSignaturePurpose | null;
  decisions: WorkflowDecision[];
}

export interface WorkflowTaskActionResult {
  taskId: string;
  workflowId: string;
  taskStatus: WorkflowTaskStatus;
  stepStatus: WorkflowStepStatus;
  workflowStatus: WorkflowInstanceStatus;
}

export interface SignatureRequestResult {
  taskId: string;
  signatureRequestId: string;
  expiresAt: string;
  maskedRecipient: string;
}

export interface SignatureConfirmResult {
  taskId: string;
  signatureActId: string;
  signedAt: string;
  taskStatus: WorkflowTaskStatus;
  stepStatus: WorkflowStepStatus;
  workflowStatus: WorkflowInstanceStatus;
}

export interface WorkflowDefinitionStep {
  order: number;
  name: string;
  kind: WorkflowStepKind;
  assigneeUserId: string;
  assigneeRoleCode?: string | null;
  activatedAt?: string | null;
  dueAt?: string | null;
  completedAt?: string | null;
  signatureRequestId?: string | null;
  signatureActId?: string | null;
}

export interface WorkflowDefinition {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  description: string;
  version: number;
  status: DefinitionStatus;
  createdAt: string;
  updatedAt?: string | null;
  steps: WorkflowStep[];
}

export interface RouteRule {
  id: string;
  tenantId: string;
  name: string;
  priority: number;
  documentType?: string | null;
  isActive: boolean;
  workflowDefinitionId: string;
  workflowDefinitionCode: string;
  createdAt: string;
}

export interface CreateDefinitionRequest {
  code: string;
  name: string;
  description: string;
  version: number;
  steps: Array<{
    order: number;
    name: string;
    kind: WorkflowStepKind;
    assigneeUserId: string;
    isRequired: boolean;
    signaturePurpose?: WorkflowSignaturePurpose | null;
    dueInHours?: number | null;
  }>;
}

export interface CreateRouteRuleRequest {
  name: string;
  priority: number;
  documentType?: string | null;
  workflowDefinitionId: string;
}
