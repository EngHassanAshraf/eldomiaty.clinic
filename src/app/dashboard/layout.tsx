import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The dashboard layout.
 *
 * `/dashboard` is admin-only and shows the clinic's users, payments, files
 * and access log. None of it may be indexed.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
