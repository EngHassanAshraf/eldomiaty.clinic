import { cookies, headers } from 'next/headers';
import type { Locale } from './i18n';
import { LOCALE_COOKIE_NAME, parseAcceptLanguage, parseLocale } from './locale';

/**
 * Request header the middleware stamps with the once-resolved locale
 * (`src/middleware.ts`). Server consumers read it first so the root
 * layout (`<html lang dir>`, `initialLocale`), page metadata and article
 * pages all agree on one value per request. Kept here (not in the
 * client-safe `locale.ts`) because only server code reads it.
 */
export const LOCALE_REQUEST_HEADER = 'x-el-domiaty-locale';

/**
 * The server-side locale resolution.
 *
 * This module imports `next/headers`, so it may only be imported from a
 * Server Component or a route handler. The client-safe primitives live in
 * `src/lib/locale.ts`.
 *
 * The resolution order, first match wins:
 *
 * 0. The `x-el-domiaty-locale` request header stamped by the middleware
 *    (`src/middleware.ts`) — the once-resolved value for this request, so
 *    every server consumer in the same request agrees. Present on normal
 *    page requests; absent in tests/environments without middleware, where
 *    the chain below takes over.
 * 1. The `?lang=` query parameter — an explicit choice (a shared link that
 *    carries the language, or the address-bar value the client switcher
 *    maintains). It wins over a stale cookie so the page the visitor
 *    actually opened renders in the language they asked for.
 * 2. The `locale` cookie — the visitor's persisted choice. The middleware
 *    (`src/middleware.ts`) rewrites it to match an explicit `?lang=`, so
 *    the two never disagree for longer than this one request.
 * 3. The `Accept-Language` header — the browser's preference.
 * 4. Arabic — the clinic's primary language.
 *
 * The cookie is the only one of the four that **persists**. The query
 * parameter applies to the current request (and is persisted to the
 * cookie by the middleware), and the header applies to the session only.
 */

export async function resolveRequestLocale(
  searchParams?: URLSearchParams | null,
  acceptLanguage?: string | null
): Promise<Locale> {
  const fromStampedHeader = parseLocale((await headers()).get(LOCALE_REQUEST_HEADER));
  if (fromStampedHeader) return fromStampedHeader;

  const fromQuery = parseLocale(searchParams?.get('lang'));
  if (fromQuery) return fromQuery;

  const cookieStore = await cookies();
  const fromCookie = parseLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  if (fromCookie) return fromCookie;

  const fromHeader = parseAcceptLanguage(acceptLanguage);
  if (fromHeader) return fromHeader;

  return 'ar';
}
