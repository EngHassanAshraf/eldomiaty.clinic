import { apiFetch } from './client';
import { FileRecord, SignedUrlResponse } from './types';

export const filesApi = {
  getFiles: () => apiFetch<FileRecord[]>('/files'),

  getFile: (id: string) => apiFetch<FileRecord>(`/files/${id}`),

  getPreview: (id: string) =>
    apiFetch<SignedUrlResponse>(`/files/${id}/preview`),

  getFullAccess: (id: string) =>
    apiFetch<SignedUrlResponse>(`/files/${id}/full-access`),

  /** Admin-only open: short-lived signed URL, not recorded as patient access. */
  openAsAdmin: (id: string) =>
    apiFetch<SignedUrlResponse>(`/admin/files/${id}/open`),

  upload: (formData: FormData) =>
    apiFetch<FileRecord>('/files', {
      method: 'POST',
      body: formData,
    }),

  update: (
    id: string,
    data: Partial<{ title: string; description: string; isPaidContent: boolean }>
  ) =>
    apiFetch<FileRecord>(`/files/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    apiFetch<void>(`/files/${id}`, { method: 'DELETE' }),

  /** Admin replace: multipart with optional `file` and/or `previewFile`. */
  replace: (id: string, formData: FormData) =>
    apiFetch<FileRecord>(`/files/${id}`, {
      method: 'PUT',
      body: formData,
    }),
};
