import { getStorageClient } from './client';
import { clampSignedUrlTtl, SIGNED_URL_TTL_DEFAULT_SECONDS } from './signed-url-ttl';

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'clinic-files';
const MAX_BYTES = 50 * 1024 * 1024;

function storagePath(fileId: string, originalName: string): string {
  const base = originalName.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9._-]/g, '_');
  return `medical/${fileId}/${base.slice(0, 100)}.pdf`;
}

export async function uploadPreviewPdf(
  fileId: string,
  data: Buffer,
  originalName: string
): Promise<string> {
  if (data.length > MAX_BYTES) throw new Error('File exceeds 50MB limit');
  if (!originalName.toLowerCase().endsWith('.pdf')) throw new Error('Only PDF files are allowed');

  const path = `medical/${fileId}/preview.pdf`;
  const { error } = await getStorageClient().storage.from(BUCKET).upload(path, data, {
    contentType: 'application/pdf',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function uploadPdf(
  fileId: string,
  data: Buffer,
  originalName: string
): Promise<string> {
  if (data.length > MAX_BYTES) throw new Error('File exceeds 50MB limit');
  if (!originalName.toLowerCase().endsWith('.pdf')) throw new Error('Only PDF files are allowed');

  const path = storagePath(fileId, originalName);
  const { error } = await getStorageClient().storage.from(BUCKET).upload(path, data, {
    contentType: 'application/pdf',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

/**
 * Replaces the stored object at an existing path (admin file/preview
 * replacement). Unlike `uploadPdf`/`uploadPreviewPdf`, this upserts, so
 * replacing into a fixed path (e.g. `preview.pdf`) overwrites instead of
 * failing with an already-exists error. Same size/type gates as upload.
 */
export async function replacePdfObject(
  path: string,
  data: Buffer,
  originalName: string
): Promise<string> {
  if (data.length > MAX_BYTES) throw new Error('File exceeds 50MB limit');
  if (!originalName.toLowerCase().endsWith('.pdf')) throw new Error('Only PDF files are allowed');

  const { error } = await getStorageClient().storage.from(BUCKET).upload(path, data, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function deletePdf(storagePath: string): Promise<void> {
  const { error } = await getStorageClient().storage.from(BUCKET).remove([storagePath]);
  if (error) throw new Error(error.message);
}

/**
 * Creates a signed URL for a stored object.
 *
 * The TTL is clamped to the maximum permitted value, so no caller — and no
 * future caller who forgets to pass one — can create a long-lived bearer
 * credential for a medical file.
 */
export async function createSignedUrl(
  storagePath: string,
  expiresIn: number = SIGNED_URL_TTL_DEFAULT_SECONDS
): Promise<string> {
  const { data, error } = await getStorageClient()
    .storage.from(BUCKET)
    .createSignedUrl(storagePath, clampSignedUrlTtl(expiresIn));
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Failed to create signed URL');
  }
  return data.signedUrl;
}
