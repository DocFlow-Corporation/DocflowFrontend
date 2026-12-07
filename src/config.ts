export interface RuntimeConfig {
  identityApiUrl?: string;
  documentsApiUrl?: string;
  workflowApiUrl?: string;
  subscriptionsApiUrl?: string;
}

declare global {
  interface Window {
    __DOCFLOW_CONFIG__?: RuntimeConfig;
  }
}

const runtime = window.__DOCFLOW_CONFIG__ ?? {};

function normalizeUrl(value: string | undefined, fallback: string) {
  const url = value?.trim() || fallback;
  return url.replace(/\/+$/, '');
}

export const config = {
  identityApiUrl: normalizeUrl(
    runtime.identityApiUrl || import.meta.env.VITE_IDENTITY_API_URL,
    '/identity-api',
  ),
  documentsApiUrl: normalizeUrl(
    runtime.documentsApiUrl || import.meta.env.VITE_DOCUMENTS_API_URL,
    '/documents-api',
  ),
  workflowApiUrl: normalizeUrl(
    runtime.workflowApiUrl || import.meta.env.VITE_WORKFLOW_API_URL,
    '/workflow-api',
  ),
  subscriptionsApiUrl: normalizeUrl(
    runtime.subscriptionsApiUrl || import.meta.env.VITE_SUBSCRIPTIONS_API_URL,
    '/subscriptions-api',
  ),
};
