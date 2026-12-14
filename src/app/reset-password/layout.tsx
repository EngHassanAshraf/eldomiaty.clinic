import type { Metadata } from 'next';
import { NOINDEX_TOKEN_METADATA } from '@/lib/seo/private-metadata';

/**
 * The reset-password layout.
 *
 * The page carries a single-use token in its query string. A crawler that
 * followed the link would **consume** the credential, and an indexed URL
 * would publish it.
 */
export const metadata: Metadata = NOINDEX_TOKEN_METADATA;

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
