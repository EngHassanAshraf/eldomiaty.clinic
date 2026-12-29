import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_MAX_AGE_SECONDS, isPublicPathname, localeFromPathPrefix, parseAcceptLanguage, parseLocale } from '@/lib/locale';

const secret = () => new TextEncoder().encode(process.env.JWT_SECRET!);

function loginRedirect(req: NextRequest, pathname: string) {
  const loginUrl = new URL('/login', req.url);
  loginUrl.searchParams.set('redirect', pathname);
  return NextResponse.redirect(loginUrl);
}

function isStaticAssetPath(pathname: string) {
  return (
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml'
  );
}

/**
 * Persists the resolved locale to the cookie when it changed.
 *
 * The URL prefix is the source of truth on public pages; the cookie is
 * what the unprefixed surfaces (auth, patient areas) read, so visiting
 * `/en/...` updates it to keep those following the same language.
 */
function applyLocaleCookie(req: NextRequest, res: NextResponse, locale: string): NextResponse {
  const existing = parseLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value);
  if (existing === locale) return res;

  res.cookies.set(LOCALE_COOKIE_NAME, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  return res;
}

/**
 * Legacy `?lang=` handling for the unprefixed surfaces: an explicit
 * parameter wins over a stale cookie (owner decision, 2026-12-24) and
 * is persisted to the cookie. Public pages no longer use `?lang=` —
 * the middleware redirects those to their prefixed form instead.
 */
function legacyLangLocale(req: NextRequest) {
  return parseLocale(req.nextUrl.searchParams.get('lang'));
}

/** Cookie ← Accept-Language ← Arabic, current for unprefixed routes. */
function preferredLocale(req: NextRequest) {
  return (
    parseLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value) ??
    parseAcceptLanguage(req.headers.get('accept-language')) ??
    'ar'
  );
}

/**
 * Resolves the locale once for this request and stamps it on a request
 * header, so every server consumer (root layout `<html lang dir>`,
 * `initialLocale`, page metadata, article pages) reads the **same**
 * resolved value instead of re-deriving it from cookie/query/header
 * independently and drifting apart.
 *
 * Order: URL prefix (public pages, the source of truth) ← legacy
 * `?lang=` ← cookie ← `Accept-Language` ← Arabic default. Returns a
 * `NextResponse.next()` carrying the stamped header; the caller then
 * applies `applyLocaleCookie` so the cookie follows the same value.
 */
export const LOCALE_REQUEST_HEADER = 'x-el-domiaty-locale';

function resolveLocaleForRequest(req: NextRequest, locale: string) {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(LOCALE_REQUEST_HEADER, locale);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

/** Legacy resolution for unprefixed routes: `?lang=` ← cookie ← header ← ar. */
function resolveLegacyLocale(req: NextRequest): string {
  return legacyLangLocale(req) ?? preferredLocale(req);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always allow these paths.
  if (isStaticAssetPath(pathname)) return NextResponse.next();
  if (pathname.startsWith('/api/auth/')) return NextResponse.next();

  const isProtectedPage =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/files') ||
    pathname.startsWith('/payment') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/settings');

  // Public pages carry their locale in the URL prefix (`/[lang]/…`).
  // A valid prefix wins over everything and is persisted to the cookie
  // so the unprefixed surfaces follow the same language.
  const prefixLocale = localeFromPathPrefix(pathname);
  if (prefixLocale) {
    return applyLocaleCookie(req, resolveLocaleForRequest(req, prefixLocale), prefixLocale);
  }

  // Unprefixed public URLs (including legacy `?lang=` links) permanently
  // redirect to their prefixed form. An explicit `?lang=` decides the
  // prefix; otherwise cookie ← Accept-Language ← Arabic.
  if (isPublicPathname(pathname)) {
    const locale = legacyLangLocale(req) ?? preferredLocale(req);
    const url = new URL(req.url);
    url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
    url.searchParams.delete('lang');
    return NextResponse.redirect(url, 308);
  }

  if (!isProtectedPage) {
    return applyLocaleCookie(req, resolveLocaleForRequest(req, resolveLegacyLocale(req)), resolveLegacyLocale(req));
  }

  const refreshToken = req.cookies.get('refresh_token')?.value;
  if (!refreshToken) {
    return loginRedirect(req, pathname);
  }

  const accessToken = req.cookies.get('access_token')?.value;

  const isDashboard = pathname.startsWith('/dashboard');
  const isSettings  = pathname.startsWith('/settings');

  if (isDashboard || isSettings) {
    if (!accessToken) {
      return loginRedirect(req, pathname);
    }
    try {
      const { payload } = await jwtVerify(accessToken, secret());
      if (payload.role !== 'ADMIN') {
        return NextResponse.redirect(new URL('/', req.url));
      }
    } catch {
      return loginRedirect(req, pathname);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/files/:path*',
    '/payment/:path*',
    '/profile/:path*',
    '/settings/:path*',
    '/((?!api/|_next/|.*\\..*).*)',
  ],
};
