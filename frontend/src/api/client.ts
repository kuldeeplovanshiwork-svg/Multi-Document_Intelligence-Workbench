import type {
  AnalysisRecord,
  BatchUploadResponse,
  HealthStatus,
  UploadedDocument,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}

export function fetchHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health');
}

export async function fetchDocuments(): Promise<UploadedDocument[]> {
  const data = await request<{ documents: UploadedDocument[] }>('/api/documents');
  return data.documents;
}

export async function fetchDocumentById(id: string): Promise<UploadedDocument> {
  const data = await request<{ document: UploadedDocument }>(
    `/api/documents/${encodeURIComponent(id)}`
  );
  return data.document;
}

export function uploadDocuments(files: File[]): Promise<BatchUploadResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  return request<BatchUploadResponse>('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
}

export function deleteDocument(id: string): Promise<{ deletedId: string }> {
  return request<{ deletedId: string }>(
    `/api/documents/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function startDocumentAnalysis(
  instruction: string,
  documentIds: string[]
): Promise<AnalysisRecord> {
  const data = await request<{ analysis: AnalysisRecord }>('/api/analyses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ instruction, documentIds }),
  });
  return data.analysis;
}

export async function fetchAnalyses(): Promise<AnalysisRecord[]> {
  const data = await request<{ analyses: AnalysisRecord[] }>('/api/analyses');
  return data.analyses;
}

export async function fetchAnalysisById(id: string): Promise<AnalysisRecord> {
  const data = await request<{ analysis: AnalysisRecord }>(
    `/api/analyses/${encodeURIComponent(id)}`
  );
  return data.analysis;
}

export function deleteAnalysis(id: string): Promise<{ deletedId: string }> {
  return request<{ deletedId: string }>(
    `/api/analyses/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
}
