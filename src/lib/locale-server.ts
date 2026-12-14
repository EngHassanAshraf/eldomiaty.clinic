import { cookies } from 'next/headers';
import type { Locale } from './i18n';
import { LOCALE_COOKIE_NAME, parseAcceptLanguage, parseLocale } from './locale';

/**
 * The server-side locale resolution.
 *
 * This module imports `next/headers`, so it may only be imported from a
 * Server Component or a route handler. The client-safe primitives live in
 * `src/lib/locale.ts`.
 *
 * The resolution order, first match wins:
 *
 * 1. The `locale` cookie — an explicit choice the visitor made.
 * 2. The `?lang=` query parameter — a shared link that carries the language.
 * 3. The `Accept-Language` header — the browser's preference.
 * 4. Arabic — the clinic's primary language.
 *
 * The cookie is the only one of the four that **persists**. The query
 * parameter applies to the current request only, and the header applies to
 * the session only.
 */

export async function resolveRequestLocale(
  searchParams?: URLSearchParams | null,
  acceptLanguage?: string | null
): Promise<Locale> {
  const cookieStore = await cookies();
  const fromCookie = parseLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  if (fromCookie) return fromCookie;

  const fromQuery = parseLocale(searchParams?.get('lang'));
  if (fromQuery) return fromQuery;

  const fromHeader = parseAcceptLanguage(acceptLanguage);
  if (fromHeader) return fromHeader;

  return 'ar';
}
