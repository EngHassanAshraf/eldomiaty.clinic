import type { Metadata } from 'next';
import type { ReactNode } from 'react';

/**
 * `/appointments` is publicly reachable but currently a coming-soon shell
 * with no indexable medical content. Keep it out of the search index until
 * real appointment information exists; still follow links so the page
 * remains crawlable for internal navigation.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: true, nocache: true },
};

export default function AppointmentsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}