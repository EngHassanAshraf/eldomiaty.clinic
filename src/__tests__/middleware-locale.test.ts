// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import LangLayout from '@/app/[lang]/layout';

/**
 * Edge cases for the locale-prefix architecture (stage 3):
 * the prefix is the source of truth on public pages, legacy unprefixed
 * and `?lang=` URLs permanently redirect to their prefixed form, and
 * the private/auth surfaces are never prefixed or redirected.
 */

function req(path: string, init: { cookie?: string; acceptLanguage?: string } = {}) {
  const headers: Record<string, string> = {};
  if (init.cookie) headers.cookie = init.cookie;
  if (init.acceptLanguage) headers['accept-language'] = init.acceptLanguage;
  return new NextRequest(`http://localhost${path}`, { headers });
}

function locationPath(res: Response): string {
  const loc = res.headers.get('location');
  if (!loc) return '';
  const url = new URL(loc);
  return `${url.pathname}${url.search}`;
}

describe('middleware locale redirects', () => {
  it('redirects / to /ar by default', async () => {
    const res = await middleware(req('/'));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/ar');
  });

  it('redirects / to the cookie locale', async () => {
    const res = await middleware(req('/', { cookie: 'locale=en' }));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/en');
  });

  it('falls back to Accept-Language when no cookie', async () => {
    const res = await middleware(req('/', { acceptLanguage: 'en-US,en;q=0.9' }));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/en');
  });

  it('cookie wins over Accept-Language', async () => {
    const res = await middleware(
      req('/', { cookie: 'locale=ar', acceptLanguage: 'en-US' }),
    );
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/ar');
  });

  it('does not redirect a direct /en/ link even with an ar cookie, and updates the cookie', async () => {
    const res = await middleware(req('/en/articles/some-slug', { cookie: 'locale=ar' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('set-cookie') || '').toContain('locale=en');
  });

  it('redirects ?lang=en to /en/... preserving other params', async () => {
    const res = await middleware(req('/articles?lang=en&page=2'));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/en/articles?page=2');
  });

  it('redirects ?lang=ar to /ar/...', async () => {
    const res = await middleware(req('/articles?lang=ar'));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/ar/articles');
  });

  it('redirects unprefixed public paths using the cookie, preserving params', async () => {
    const res = await middleware(req('/articles?page=3', { cookie: 'locale=en' }));
    expect(res.status).toBe(308);
    expect(locationPath(res)).toBe('/en/articles?page=3');
  });

  it('leaves invalid prefixes for the router 404 (no redirect into /ar/fr/…)', async () => {
    for (const path of ['/fr/articles', '/de']) {
      const res = await middleware(req(path));
      expect(res.headers.get('location')).toBeNull();
      expect(locationPath(res)).not.toContain('/ar/fr');
    }
  });
});

describe('[lang] layout gate', () => {
  async function digestOf(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
      return '';
    } catch (e) {
      return String((e as { digest?: unknown })?.digest ?? e);
    }
  }

  it('404s invalid locale segments', async () => {
    expect(
      await digestOf(LangLayout({ children: null, params: Promise.resolve({ lang: 'fr' }) })),
    ).toContain('404');
    expect(
      await digestOf(LangLayout({ children: null, params: Promise.resolve({ lang: 'de' }) })),
    ).toContain('404');
  });

  it('accepts ar and en', async () => {
    await expect(
      LangLayout({ children: null, params: Promise.resolve({ lang: 'ar' }) }),
    ).resolves.toBeTruthy();
    await expect(
      LangLayout({ children: null, params: Promise.resolve({ lang: 'en' }) }),
    ).resolves.toBeTruthy();
  });
});

describe('middleware private/auth surfaces', () => {
  it('redirects unauthenticated /dashboard to /login, never to /ar/dashboard', async () => {
    const res = await middleware(req('/dashboard'));
    const loc = locationPath(res);
    expect(loc.startsWith('/login')).toBe(true);
    expect(loc).not.toContain('/ar/dashboard');
  });

  it('redirects unauthenticated /settings to /login', async () => {
    const res = await middleware(req('/settings'));
    expect(locationPath(res).startsWith('/login')).toBe(true);
  });

  it('leaves /login untouched (no prefix redirect)', async () => {
    const res = await middleware(req('/login'));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('does not turn a prefixed private path into a redirect chain', async () => {
    const res = await middleware(req('/en/dashboard'));
    expect(res.headers.get('location')).toBeNull();
  });
});
