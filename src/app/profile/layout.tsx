import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The profile layout.
 *
 * `/profile` is the patient's own page — their name, their payment requests
 * and their medical file list. It must never be indexed.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
