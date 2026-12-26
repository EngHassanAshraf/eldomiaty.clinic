/**
 * The clinic's canonical public origin — the single source for every
 * absolute URL the site emits (canonicals, OpenGraph, sitemap, robots,
 * structured data, cover-image host checks).
 *
 * This is a code constant, not an environment variable, on purpose:
 * there is exactly one production origin, and letting it drift per
 * environment is how staging URLs leak into canonicals. If the domain
 * ever changes, change it here only.
 *
 * Note this is the *canonical* origin, not the runtime origin: locally
 * and on `*.vercel.app` deployments the app still serves fine — only
 * the emitted absolute URLs point at the production host. Runtime links
 * that must follow the actual deployment (email one-time links, server
 * API base) keep using `NEXT_PUBLIC_APP_URL` instead.
 */
export const SITE_URL = "https://eldomiaty.clinic";

/** Hostname form of {@link SITE_URL}, for host comparisons. */
export const SITE_HOST = "eldomiaty.clinic";

/** `www` variant of the canonical host (redirects to apex at the edge). */
export const SITE_WWW_HOST = "www.eldomiaty.clinic";

/** Absolute canonical URL for a site-relative path (`''`/`'/'` = home). */
export function siteUrl(path: string): string {
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
