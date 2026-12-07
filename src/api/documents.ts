import { config } from '../config';
import { apiBlob, apiRequest } from './client';
import type {
  CreateDocumentRequest,
  CreateDocumentResult,
  DocumentContent,
  DocumentDetails,
  DocumentStatus,
  DocumentSummary,
  DocumentTemplateType,
  PagedResult,
} from './types';

export interface DocumentListParams {
  templateType?: DocumentTemplateType | '';
  status?: DocumentStatus | '';
  search?: string;
  page?: number;
  pageSize?: number;
}

export const documentsApi = {
  list(params: DocumentListParams = {}) {
    const query = new URLSearchParams();

    if (params.templateType) query.set('templateType', params.templateType);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    query.set('page', String(params.page ?? 1));
    query.set('pageSize', String(params.pageSize ?? 20));

    return apiRequest<PagedResult<DocumentSummary>>(
      config.documentsApiUrl,
      `/api/documents?${query.toString()}`,
    );
  },

  get(documentId: string) {
    return apiRequest<DocumentDetails>(
      config.documentsApiUrl,
      `/api/documents/${documentId}`,
    );
  },

  create(input: CreateDocumentRequest) {
    return apiRequest<CreateDocumentResult>(
      config.documentsApiUrl,
      '/api/documents',
      { method: 'POST', body: input },
    );
  },

  addVersion(documentId: string, content: DocumentContent) {
    return apiRequest<CreateDocumentResult>(
      config.documentsApiUrl,
      `/api/documents/${documentId}/versions`,
      { method: 'POST', body: { content } },
    );
  },

  remove(documentId: string) {
    return apiRequest<void>(config.documentsApiUrl, `/api/documents/${documentId}`, {
      method: 'DELETE',
    });
  },

  downloadPdf(documentId: string, versionId?: string) {
    const path = versionId
      ? `/api/documents/${documentId}/versions/${versionId}/pdf`
      : `/api/documents/${documentId}/pdf`;

    return apiBlob(config.documentsApiUrl, path);
  },
};
