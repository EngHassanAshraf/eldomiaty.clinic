import { beforeAll, describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

/**
 * The private areas must not be discoverable.
 *
 * Three layers protect them, and this test asserts the first two:
 *
 * 1. `robots.txt` disallows them.
 * 2. `sitemap.xml` omits them, and each private layout sets `noindex`.
 *
 * The third layer — the middleware — is the real access control, and it is
 * asserted separately in `middleware-protection.test.ts`.
 */

/** The path prefixes that are behind authentication. */
const PRIVATE_PREFIXES = [
  '/dashboard',
  '/profile',
  '/settings',
  '/payment',
  '/files',
  '/api',
  '/maintenance',
];

/** The paths that carry a single-use token. */
const TOKEN_PATHS = ['/reset-password', '/verify-email', '/forgot-password'];

/** Public paths that must stay crawlable but must not be listed. */
const NON_INDEXABLE_PUBLIC_PATHS = ['/appointments', '/login', '/register'];

describe('robots.txt', () => {
  const rules = robots().rules as unknown as {
    userAgent: string;
    allow: string;
    disallow: string[];
  }[];

  it('has at least one rule', () => {
    expect(rules.length).toBeGreaterThan(0);
  });

  it('disallows every private area', () => {
    for (const prefix of PRIVATE_PREFIXES) {
      // `robots.txt` matches on a path prefix, so `/api/` covers `/api/...`.
      // Accept either form in the disallow list.
      const covered =
        rules[0].disallow.includes(prefix) || rules[0].disallow.includes(`${prefix}/`);
      expect(covered).toBe(true);
    }
  });

  it('disallows every one-time-link path', () => {
    for (const path of TOKEN_PATHS) {
      expect(rules[0].disallow).toContain(path);
    }
  });

  it('still allows the public pages', () => {
    expect(rules[0].allow).toBe('/');
  });

  it('points at a sitemap', () => {
    expect(robots().sitemap).toContain('/sitemap.xml');
  });
});

describe('sitemap.xml', () => {
  let entries: Awaited<ReturnType<typeof sitemap>>;

  beforeAll(async () => {
    // The sitemap is async (published articles are read from the database);
    // resolve it once for the whole suite.
    entries = await sitemap();
  });

  it('has at least one entry', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it('omits every private area', () => {
    for (const entry of entries) {
      const path = new URL(entry.url).pathname;
      for (const prefix of PRIVATE_PREFIXES) {
        expect(path.startsWith(prefix)).toBe(false);
      }
    }
  });

  it('omits every one-time-link path', () => {
    for (const entry of entries) {
      const path = new URL(entry.url).pathname;
      for (const tokenPath of TOKEN_PATHS) {
        expect(path.startsWith(tokenPath)).toBe(false);
      }
    }
  });

  it('omits the noindex public pages', () => {
    for (const entry of entries) {
      const path = new URL(entry.url).pathname;
      for (const path_ of NON_INDEXABLE_PUBLIC_PATHS) {
        expect(path === path_ || path.startsWith(`${path_}/`)).toBe(false);
      }
    }
  });

  it('includes the home page in both locales', () => {
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain('/ar');
    expect(paths).toContain('/en');
  });

  it('lists both locale variants of every published article', () => {
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    const slugs = new Set(
      paths
        .map((p) => p.match(/^\/(?:ar|en)\/articles\/([^/]+)$/)?.[1])
        .filter(Boolean),
    );
    for (const slug of slugs) {
      expect(paths).toContain(`/ar/articles/${slug}`);
      expect(paths).toContain(`/en/articles/${slug}`);
    }
  });

  it('lists service, branch and legal pages in both locales', () => {
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    for (const p of [
      '/ar/services/icsi',
      '/en/services/icsi',
      '/ar/branches/mohandessin',
      '/en/branches/mohandessin',
      '/ar/privacy',
      '/en/privacy',
      '/ar/terms',
      '/en/terms',
    ]) {
      expect(paths).toContain(p);
    }
  });

  it('has no duplicate URLs', () => {
    const urls = entries.map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('never lists the appointments shell or legacy ?lang= URLs', () => {
    for (const entry of entries) {
      expect(entry.url).not.toContain('appointments');
      expect(entry.url).not.toContain('?lang=');
    }
  });

  it('uses absolute URLs', () => {
    for (const entry of entries) {
      expect(entry.url.startsWith('https://')).toBe(true);
    }
  });
});
