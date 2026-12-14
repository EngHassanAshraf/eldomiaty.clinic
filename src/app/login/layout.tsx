import type { Metadata } from 'next';
import { AUTH_ROUTE_METADATA } from '@/lib/seo/auth-route-metadata';

/**
 * The login layout.
 *
 * The login page emits `noindex, follow` and is **not** in `robots.txt`'s
 * disallow list — see `src/lib/seo/auth-route-metadata.ts` for why the two
 * are not in conflict.
 */
export const metadata: Metadata = {
  ...AUTH_ROUTE_METADATA,
  alternates: { canonical: '/login' },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
