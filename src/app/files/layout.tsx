import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The files layout.
 *
 * `/files` is the patient's own medical file list. It must never be indexed.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function FilesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
