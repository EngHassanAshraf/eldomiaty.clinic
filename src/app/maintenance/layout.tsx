import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The maintenance layout.
 *
 * The maintenance page exists for a specific period. It must never be
 * indexed, and it must never be cached.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function MaintenanceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
