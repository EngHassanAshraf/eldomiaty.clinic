import type { Locale } from './i18n';

/**
 * The locale primitives.
 *
 * This module is **client-safe**: it imports nothing from `next/headers`.
 * The server-side resolution lives in `src/lib/locale-server.ts`, which
 * imports this module.
 *
 * The split exists because `src/lib/LocaleContext.tsx` is a client component
 * and it needs the cookie name and the parser. Importing `next/headers` into
 * a module a client component pulls in is a build error: `next/headers` only
 * works in a Server Component.
 */

export const LOCALE_COOKIE_NAME = 'locale';
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Whether a pathname belongs to the public, locale-prefixed surface
 * (`/`, `/articles…`, `/appointments…`, `/services…`, `/branches…`,
 * `/privacy`, `/terms`). Everything else (auth, patient areas, API)
 * stays unprefixed and follows the locale cookie.
 */
const PUBLIC_PREFIXES = ['/articles', '/appointments', '/services', '/branches'];

export function isPublicPathname(pathname: string): boolean {
  if (pathname === '/' || pathname === '/privacy' || pathname === '/terms') {
    return true;
  }
  return PUBLIC_PREFIXES.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** The locale of an exact `/ar` or `/en` first segment, else `null`. */
export function localeFromPathPrefix(pathname: string): Locale | null {
  const seg = pathname.split('/')[1];
  return seg === 'ar' || seg === 'en' ? seg : null;
}

/** Strips a valid locale prefix: `/en/articles/x` → `/articles/x`, `/en` → `/`. */
export function stripLocalePrefix(pathname: string): string {
  if (!localeFromPathPrefix(pathname)) return pathname;
  const rest = '/' + pathname.split('/').slice(2).join('/');
  return rest === '//' ? '/' : rest;
}

/**
 * Prefixes a public path with the locale (`/articles` → `/en/articles`,
 * `/#about` → `/en/#about`, `/` → `/en`). Non-public paths (private
 * areas, auth, external/hash-only links) pass through unchanged, so it
 * is safe to apply at any internal link site.
 */
export function localizedPublicPath(path: string, locale: Locale): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith('#')) return path;
  const suffixIndex = path.search(/[?#]/);
  const pathname = suffixIndex === -1 ? path : path.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : path.slice(suffixIndex);
  if (!isPublicPathname(pathname)) return path;
  if (localeFromPathPrefix(pathname)) return path;
  // Root keeps its slash before a hash (`/en/#about`), not before a query.
  const middle =
    pathname === '/' ? (suffix.startsWith('#') ? '/' : '') : pathname;
  return `/${locale}${middle}${suffix}`;
}

/**
 * Parses a locale value, returning `null` for anything unrecognised.
 *
 * The value is matched loosely (`en-US` → `en`) because a browser header
 * carries a region, while the app only has two locales.
 */
export function parseLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;

  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;

  const base = normalized.split('-')[0].split('_')[0];

  if (base === 'ar') return 'ar';
  if (base === 'en') return 'en';

  return null;
}

/**
 * Picks the locale from an `Accept-Language` header.
 *
 * The header is a list of weighted preferences, e.g.
 * `en-US,en;q=0.9,ar;q=0.8`. The **first** entry wins, because the browser
 * puts the user's preferred language first. A later `q=` value is not
 * consulted — a browser that prefers Arabic will not put English first.
 */
export function parseAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;

  const entries = header
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  for (const entry of entries) {
    // Strip the `;q=…` weight.
    const value = entry.split(';')[0].trim();
    const locale = parseLocale(value);
    if (locale) return locale;
  }

  return null;
}
