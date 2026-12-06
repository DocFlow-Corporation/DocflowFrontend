import { config } from '../config';
import { apiRequest } from './client';
import type {
  CreateDefinitionRequest,
  CreateRouteRuleRequest,
  RouteRule,
  SignatureConfirmResult,
  SignatureRequestResult,
  StartWorkflowResult,
  WorkflowComment,
  WorkflowDashboardSummary,
  WorkflowDefinition,
  WorkflowDetails,
  WorkflowInstanceStatus,
  WorkflowListItem,
  WorkflowPagedResult,
  WorkflowTaskActionResult,
  WorkflowTaskDetails,
  WorkflowTaskListItem,
  WorkflowTaskStatus,
} from './types';

function idempotencyHeaders() {
  return { 'Idempotency-Key': crypto.randomUUID() };
}

export const workflowApi = {
  list(input: {
    status?: WorkflowInstanceStatus | '';
    documentId?: string;
    skip?: number;
    take?: number;
  } = {}) {
    const query = new URLSearchParams();

    if (input.status !== undefined && input.status !== '') {
      query.set('status', String(input.status));
    }
    if (input.documentId) query.set('documentId', input.documentId);
    query.set('skip', String(input.skip ?? 0));
    query.set('take', String(input.take ?? 20));

    return apiRequest<WorkflowPagedResult<WorkflowListItem>>(
      config.workflowApiUrl,
      `/api/v1/workflows?${query.toString()}`,
    );
  },

  get(workflowId: string) {
    return apiRequest<WorkflowDetails>(
      config.workflowApiUrl,
      `/api/v1/workflows/${workflowId}`,
    );
  },

  start(documentId: string, versionId: string, assigneeUserId?: string) {
    return apiRequest<StartWorkflowResult>(
      config.workflowApiUrl,
      '/api/v1/workflows',
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: {
          documentId,
          versionId,
          correlationId: null,
          assigneeUserId: assigneeUserId || null,
        },
      },
    );
  },

  cancel(workflowId: string, comment?: string) {
    return apiRequest<void>(
      config.workflowApiUrl,
      `/api/v1/workflows/${workflowId}/cancel`,
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: { comment: comment || null },
      },
    );
  },

  listComments(workflowId: string) {
    return apiRequest<WorkflowComment[]>(
      config.workflowApiUrl,
      `/api/v1/workflows/${workflowId}/comments`,
    );
  },

  addComment(workflowId: string, text: string, stepId?: string) {
    return apiRequest<WorkflowComment>(
      config.workflowApiUrl,
      `/api/v1/workflows/${workflowId}/comments`,
      {
        method: 'POST',
        body: { text, stepId: stepId || null },
      },
    );
  },

  listMyTasks(input: {
    status?: WorkflowTaskStatus | '';
    skip?: number;
    take?: number;
  } = {}) {
    const query = new URLSearchParams();

    if (input.status !== undefined && input.status !== '') {
      query.set('status', String(input.status));
    }
    query.set('skip', String(input.skip ?? 0));
    query.set('take', String(input.take ?? 20));

    return apiRequest<WorkflowPagedResult<WorkflowTaskListItem>>(
      config.workflowApiUrl,
      `/api/v1/tasks/my?${query.toString()}`,
    );
  },

  getTask(taskId: string) {
    return apiRequest<WorkflowTaskDetails>(
      config.workflowApiUrl,
      `/api/v1/tasks/${taskId}`,
    );
  },

  approveTask(taskId: string, comment?: string) {
    return apiRequest<WorkflowTaskActionResult>(
      config.workflowApiUrl,
      `/api/v1/tasks/${taskId}/approve`,
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: { comment: comment || null },
      },
    );
  },

  rejectTask(taskId: string, comment: string) {
    return apiRequest<WorkflowTaskActionResult>(
      config.workflowApiUrl,
      `/api/v1/tasks/${taskId}/reject`,
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: { comment },
      },
    );
  },

  requestSignature(taskId: string, channel = 0) {
    return apiRequest<SignatureRequestResult>(
      config.workflowApiUrl,
      `/api/v1/tasks/${taskId}/signature/request`,
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: { channel, correlationId: null },
      },
    );
  },

  confirmSignature(taskId: string, signatureRequestId: string, code: string) {
    return apiRequest<SignatureConfirmResult>(
      config.workflowApiUrl,
      `/api/v1/tasks/${taskId}/signature/confirm`,
      {
        method: 'POST',
        headers: idempotencyHeaders(),
        body: { signatureRequestId, code },
      },
    );
  },

  getDashboardSummary() {
    return apiRequest<WorkflowDashboardSummary>(
      config.workflowApiUrl,
      '/api/v1/dashboard/workflow-summary',
    );
  },

  listDefinitions() {
    return apiRequest<WorkflowDefinition[]>(
      config.workflowApiUrl,
      '/api/v1/workflow-definitions',
    );
  },

  getDefinition(definitionId: string) {
    return apiRequest<WorkflowDefinition>(
      config.workflowApiUrl,
      `/api/v1/workflow-definitions/${definitionId}`,
    );
  },

  createDefinition(input: CreateDefinitionRequest) {
    return apiRequest<WorkflowDefinition>(
      config.workflowApiUrl,
      '/api/v1/workflow-definitions',
      { method: 'POST', body: input },
    );
  },

  activateDefinition(definitionId: string) {
    return apiRequest<WorkflowDefinition>(
      config.workflowApiUrl,
      `/api/v1/admin/workflow-definitions/${definitionId}/activate`,
      { method: 'POST' },
    );
  },

  archiveDefinition(definitionId: string) {
    return apiRequest<WorkflowDefinition>(
      config.workflowApiUrl,
      `/api/v1/admin/workflow-definitions/${definitionId}/archive`,
      { method: 'POST' },
    );
  },

  listRouteRules() {
    return apiRequest<RouteRule[]>(
      config.workflowApiUrl,
      '/api/v1/admin/workflow-route-rules',
    );
  },

  createRouteRule(input: CreateRouteRuleRequest) {
    return apiRequest<RouteRule>(
      config.workflowApiUrl,
      '/api/v1/admin/workflow-route-rules',
      { method: 'POST', body: input },
    );
  },

  deactivateRouteRule(routeRuleId: string) {
    return apiRequest<RouteRule>(
      config.workflowApiUrl,
      `/api/v1/admin/workflow-route-rules/${routeRuleId}/deactivate`,
      { method: 'POST' },
    );
  },
};
