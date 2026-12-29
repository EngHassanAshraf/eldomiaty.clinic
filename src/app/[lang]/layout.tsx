import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * The locale segment for every public page (`/ar/…`, `/en/…`).
 *
 * The URL prefix is the single source of truth for language on these
 * routes: pages and metadata read `lang` from here, and the client
 * locale provider derives the same value from the pathname. Anything
 * else under this segment (`/fr/…`) is a genuine 404, not a silent
 * fallback — a wrong prefix must never serve half-localized content.
 */
export default async function LangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ar' && lang !== 'en') notFound();
  return <>{children}</>;
}
