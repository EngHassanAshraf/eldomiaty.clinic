import type { Metadata } from 'next';

/**
 * The metadata for an auth route (`/login`, `/register`).
 *
 * These pages emit **`noindex, follow`**, not `noindex, nofollow`:
 *
 * - `noindex` — the page must not appear in a search index. A search result
 *   for "clinic login" is a low-value result that competes with the clinic's
 *   real pages.
 * - `follow` — a crawler may follow the links *on* the page. The page links
 *   to the public content, and following them is how the crawler discovers it.
 *
 * And they are **not** in `robots.txt`'s disallow list, which is the part
 * that looks contradictory and is not: a `Disallow` stops the crawler from
 * fetching the page, so it would never read the `noindex` — and a URL that is
 * already indexed stays indexed, because the crawler never re-fetches it.
 * For an auth route, `noindex` on a *crawlable* page is the effective signal.
 *
 * The self-canonical says the page has exactly one address, so a crawler
 * that reached `/login?redirect=/profile` consolidates on `/login`.
 */
export const AUTH_ROUTE_METADATA: Metadata = {
  robots: {
    index: false,
    follow: true,
    nocache: true,
    googleBot: {
      index: false,
      follow: true,
      noimageindex: true,
    },
  },
  alternates: {
    canonical: '/',
  },
};
