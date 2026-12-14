import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import { NOINDEX_METADATA, NOINDEX_TOKEN_METADATA } from '../private-metadata';
import { AUTH_ROUTE_METADATA } from '../auth-route-metadata';

/**
 * The §2.2 indexing-policy consistency test.
 *
 * The rule is **exactly one operative signal per route class**:
 *
 * | Route class | robots.txt | Page metadata |
 * |---|---|---|
 * | Public | not disallowed | `index: true` (the inherited default) |
 * | Private (member/admin) | `Disallow` | `noindex, nofollow` |
 * | Auth (login, register) | **not** disallowed | `noindex, follow` + a self-canonical |
 * | One-time link | `Disallow` | `noindex, nofollow` |
 *
 * Two mistakes are possible, and both are failures:
 *
 * - **Both** a `Disallow` and a crawlable `noindex`. The `Disallow` stops the
 *   crawler from ever reading the `noindex`, and a URL that is already
 *   indexed stays indexed — because the crawler never re-fetches it. The
 *   `noindex` is inert.
 * - **Neither**. Nothing stops the page from being indexed.
 */

const rules = robots().rules as unknown as {
  userAgent: string;
  allow: string;
  disallow: string[];
}[];

function isDisallowed(path: string): boolean {
  return rules[0].disallow.some(
    (entry) => path === entry || path.startsWith(entry.endsWith('/') ? entry : `${entry}/`)
  );
}

/** The private areas. */
const PRIVATE_ROUTES = ['/dashboard', '/files', '/profile', '/settings', '/payment'];

/** The auth routes. */
const AUTH_ROUTES = ['/login', '/register'];

/** The one-time-link routes. */
const TOKEN_ROUTES = ['/reset-password', '/forgot-password'];

/** The public routes. */
const PUBLIC_ROUTES = ['/', '/articles', '/appointments'];

describe('the §2.2 indexing policy', () => {
  it('has exactly one rule', () => {
    expect(rules).toHaveLength(1);
  });

  describe('private routes', () => {
    it.each(PRIVATE_ROUTES)('%s is disallowed in robots.txt', (path) => {
      expect(isDisallowed(path)).toBe(true);
    });

    it('the private metadata sets index: false and follow: false', () => {
      expect(NOINDEX_METADATA.robots).toMatchObject({ index: false, follow: false });
    });
  });

  describe('auth routes', () => {
    it.each(AUTH_ROUTES)('%s is NOT disallowed in robots.txt', (path) => {
      // A Disallow would stop the crawler from reading the noindex, which
      // would make the noindex inert and leave an indexed URL indexed.
      expect(isDisallowed(path)).toBe(false);
    });

    it('the auth metadata sets index: false and follow: true', () => {
      expect(AUTH_ROUTE_METADATA.robots).toMatchObject({ index: false, follow: true });
    });

    it('the auth metadata carries a self-canonical', () => {
      expect(AUTH_ROUTE_METADATA.alternates?.canonical).toBeDefined();
    });
  });

  describe('one-time-link routes', () => {
    it.each(TOKEN_ROUTES)('%s is disallowed in robots.txt', (path) => {
      expect(isDisallowed(path)).toBe(true);
    });

    it('the token metadata sets index: false and follow: false', () => {
      expect(NOINDEX_TOKEN_METADATA.robots).toMatchObject({ index: false, follow: false });
    });
  });

  describe('public routes', () => {
    it.each(PUBLIC_ROUTES)('%s is not disallowed', (path) => {
      expect(isDisallowed(path)).toBe(false);
    });
  });

  describe('the API', () => {
    it('is disallowed', () => {
      expect(isDisallowed('/api/articles')).toBe(true);
    });
  });
});
