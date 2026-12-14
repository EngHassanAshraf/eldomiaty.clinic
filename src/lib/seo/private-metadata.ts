import type { Metadata } from 'next';

/**
 * The metadata for a private, authenticated page.
 *
 * The root layout sets `robots: { index: true, follow: true }` as a site-wide
 * default, because most of the site is public. Every private page must
 * override it with `NOINDEX_METADATA`.
 *
 * A crawled private page is a real disclosure: the page title carries a
 * patient's name, and the page body carries their medical file list. A
 * search index is not an appropriate place for either.
 *
 * `robots.txt` is the second layer. This metadata is the first: it is the
 * thing a crawler actually honours when it renders the page, and it works
 * even for a URL that was linked from elsewhere.
 */
export const NOINDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

/**
 * The metadata for a page that must never be indexed, because it carries a
 * single-use token in its URL.
 *
 * A crawler that follows such a link would **consume** the credential.
 */
export const NOINDEX_TOKEN_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};
