import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_MAX_AGE_SECONDS, parseAcceptLanguage, parseLocale } from '@/lib/locale';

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
 * Applies a `?lang=` parameter to the locale cookie.
 *
 * A shared link that carries the language is a real requirement: a patient
 * forwarding a page to a relative should see it in their own language. The
 * middleware is the only place that can see the query string before the
 * layout renders, so this is where the parameter becomes a cookie.
 *
 * An **explicit `?lang=` always wins** over any existing cookie: the link
 * the visitor actually opened is the clearest statement of the language
 * they want to read this page in, and the cookie is updated to match so
 * the choice persists after navigation (owner decision, 2026-12-24).
 * This mirrors the resolution order in `src/lib/locale-server.ts`.
 */
function applyLangParam(req: NextRequest, res: NextResponse): NextResponse {
  const requested = parseLocale(req.nextUrl.searchParams.get('lang'));
  if (!requested) return res;

  const existing = parseLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value);
  if (existing === requested) return res;

  res.cookies.set(LOCALE_COOKIE_NAME, requested, {
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  return res;
}

/**
 * Resolves the locale once for this request and stamps it on a request
 * header, so every server consumer (root layout `<html lang dir>`,
 * `initialLocale`, page metadata, article pages) reads the **same**
 * resolved value instead of re-deriving it from cookie/query/header
 * independently and drifting apart.
 *
 * Order mirrors `src/lib/locale-server.ts`: explicit `?lang=` ← cookie ←
 * `Accept-Language` ← Arabic default. Returns a `NextResponse.next()`
 * carrying the stamped header; the caller then applies `applyLangParam`
 * for the cookie rewrite.
 */
export const LOCALE_REQUEST_HEADER = 'x-el-domiaty-locale';

function resolveLocaleForRequest(req: NextRequest) {
  const fromQuery = parseLocale(req.nextUrl.searchParams.get('lang'));
  const fromCookie = parseLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value);
  const locale = fromQuery ?? fromCookie ?? parseAcceptLanguage(req.headers.get('accept-language')) ?? 'ar';

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(LOCALE_REQUEST_HEADER, locale);
  return NextResponse.next({ request: { headers: requestHeaders } });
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

  if (!isProtectedPage) {
    return applyLangParam(req, resolveLocaleForRequest(req));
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
