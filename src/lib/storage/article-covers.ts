import { randomUUID } from 'node:crypto';
import { getStorageClient } from './client';

/**
 * Article cover images in Supabase Storage.
 *
 * Server-only module: it reads `SUPABASE_SECRET_KEY` (via the shared
 * storage client), so it must never be imported from a client component.
 * The browser uploads through `POST /api/articles/cover`, which is the
 * only path that reaches this code.
 *
 * The bucket name is environment-driven (`SUPABASE_ARTICLE_COVER_IMAGE_BUCKET`,
 * default `article_cover_image`) and the bucket must be **public**: cover
 * URLs are emitted into OpenGraph/JSON-LD for crawlers and rendered with
 * `next/image`, neither of which can present a signed credential.
 *
 * What gets stored in the `cover_image_url` column for a new upload is
 * the storage *path* (`covers/<uuid>.<ext>`), not a URL. Legacy values
 * (an https URL on the clinic host, or a root-relative path) keep
 * working untouched: {@link resolveArticleCoverUrl} passes them through
 * and only turns bare storage paths into public URLs.
 */

const BUCKET =
  process.env.SUPABASE_ARTICLE_COVER_IMAGE_BUCKET || 'article_cover_image';

export const ARTICLE_COVER_MAX_BYTES = 5 * 1024 * 1024;

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const ARTICLE_COVER_CONTENT_TYPES = Object.keys(
  EXTENSION_BY_CONTENT_TYPE,
);

/** A stored cover path issued by {@link uploadArticleCover}: `covers/<uuid>.<ext>`. */
const STORAGE_PATH_PATTERN = /^covers\/[A-Za-z0-9._-]+$/;

export function isArticleCoverStoragePath(value: string): boolean {
  return STORAGE_PATH_PATTERN.test(value) && !value.includes('..');
}

/**
 * Turns a stored cover value into a URL a browser/crawler can fetch:
 * storage paths become public Supabase URLs; legacy absolute and
 * root-relative values pass through unchanged.
 */
export function resolveArticleCoverUrl(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  if (
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    value.startsWith('/')
  ) {
    return value;
  }
  if (!isArticleCoverStoragePath(value)) return null;
  const base = process.env.SUPABASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${value}`;
}

/**
 * Validates an uploaded cover file descriptor. Returns an error message
 * or `null` when acceptable. The extension stored server-side is derived
 * from the validated content type, never from the client's filename.
 */
export function validateArticleCoverFile(file: {
  size: number;
  type: string;
}): string | null {
  if (file.size === 0) return 'File is empty';
  if (file.size > ARTICLE_COVER_MAX_BYTES) {
    return `File exceeds the ${ARTICLE_COVER_MAX_BYTES / (1024 * 1024)}MB limit`;
  }
  if (!EXTENSION_BY_CONTENT_TYPE[file.type]) {
    return 'Only JPEG, PNG and WebP images are allowed';
  }
  return null;
}

export async function uploadArticleCover(
  data: Buffer,
  contentType: string,
): Promise<string> {
  const ext = EXTENSION_BY_CONTENT_TYPE[contentType];
  if (!ext) throw new Error('Only JPEG, PNG and WebP images are allowed');
  if (data.length > ARTICLE_COVER_MAX_BYTES) {
    throw new Error(
      `File exceeds the ${ARTICLE_COVER_MAX_BYTES / (1024 * 1024)}MB limit`,
    );
  }
  const path = `covers/${randomUUID()}.${ext}`;
  const { error } = await getStorageClient()
    .storage.from(BUCKET)
    .upload(path, data, { contentType, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function deleteArticleCover(path: string): Promise<void> {
  const { error } = await getStorageClient()
    .storage.from(BUCKET)
    .remove([path]);
  if (error) throw new Error(error.message);
}

/**
 * Deletes the stored object behind a cover value when (and only when) it
 * is one of our storage paths. Legacy external/relative URLs are never
 * touched. Failures are the caller's to log: cleanup runs after the
 * database write has already succeeded.
 */
export async function deleteStoredArticleCover(
  value: string | null | undefined,
): Promise<void> {
  if (!value || !isArticleCoverStoragePath(value)) return;
  await deleteArticleCover(value);
}
