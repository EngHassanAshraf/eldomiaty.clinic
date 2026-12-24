import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { UI } from '@/lib/i18n';
import { resolveRequestLocale } from '@/lib/locale-server';
import NotFoundContent from './not-found-content';

/**
 * Custom 404 page (`src/app/not-found.tsx`) — server wrapper.
 *
 * Only the `<head>` metadata lives here, because `metadata` exports are
 * server-only. The visible body is a client component
 * (`src/app/not-found-content.tsx`) so it reacts instantly to the navbar
 * language switcher, which flips React state + cookie without a server
 * round-trip; a server component's text would stay frozen in the rendered
 * language until the next navigation.
 *
 * The page returns a real HTTP 404 — the correct crawler signal for a
 * missing resource, same reasoning as the draft-article 404 in
 * `src/app/articles/[id]/page.tsx`. The requested URL is never echoed
 * into the page.
 *
 * The root layout already provides `<html lang dir>`, the Navbar and the
 * `<main>` landmark, so the body is a `<section>` (no nested main) with a
 * single `<h1>`; the giant numeral is decorative (`aria-hidden`).
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveRequestLocale(null, (await headers()).get('accept-language'));
  const t = UI[locale];
  return {
    title: t.notFoundTitle,
    description: t.notFoundMessage,
    robots: { index: false, follow: true },
  };
}

export default function NotFound() {
  return <NotFoundContent />;
}
