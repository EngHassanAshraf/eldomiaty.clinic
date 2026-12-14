import type { Metadata } from 'next';
import { AUTH_ROUTE_METADATA } from '@/lib/seo/auth-route-metadata';

export const metadata: Metadata = {
    ...AUTH_ROUTE_METADATA,
    alternates: { canonical: '/verify-email' },
    referrer: 'no-referrer',
};

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}