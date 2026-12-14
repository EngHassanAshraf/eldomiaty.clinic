import { NextRequest, NextResponse } from 'next/server';
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_MAX_AGE_SECONDS, parseLocale } from '@/lib/locale';

/**
 * POST /api/locale
 *
 * Persists the visitor's language choice in a cookie.
 *
 * The cookie is `httpOnly: false` on purpose — the client reads it to
 * initialise the locale context, so the first paint after a change is in the
 * right language rather than flashing Arabic and then switching.
 *
 * The value is validated: an unrecognised locale is rejected with 400
 * rather than being written, so the cookie can only ever hold a supported
 * language.
 */
export async function POST(req: NextRequest) {
  let body: { locale?: unknown };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const locale = parseLocale(typeof body.locale === 'string' ? body.locale : null);
  if (!locale) {
    return NextResponse.json({ error: 'Invalid locale' }, { status: 400 });
  }

  const res = NextResponse.json({ locale });
  res.cookies.set(LOCALE_COOKIE_NAME, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    path: '/',
    sameSite: 'lax',
    // The cookie carries no secret and is read by the client, so it is not
    // httpOnly. It is still `secure` in production.
    secure: process.env.NODE_ENV === 'production',
  });

  return res;
}
