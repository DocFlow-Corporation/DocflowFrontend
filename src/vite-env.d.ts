/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE_PATH?: string;
  readonly VITE_IDENTITY_API_URL?: string;
  readonly VITE_DOCUMENTS_API_URL?: string;
  readonly VITE_WORKFLOW_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
