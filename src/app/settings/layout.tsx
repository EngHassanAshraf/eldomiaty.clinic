import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The settings layout.
 *
 * `/settings` is admin-only and controls registration, maintenance mode and
 * the clinic details. None of it may be indexed.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
