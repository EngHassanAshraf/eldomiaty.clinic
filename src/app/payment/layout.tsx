import type { Metadata } from 'next';
import { NOINDEX_METADATA } from '@/lib/seo/private-metadata';

/**
 * The payment layout.
 *
 * `/payment` is the patient's own payment area. It must never be indexed.
 */
export const metadata: Metadata = NOINDEX_METADATA;

export default function PaymentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
