import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The forgot-password layout.
 *
 * The page is a credential-adjacent form. It must never be indexed, and the
 * link that carries the token is separate.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
