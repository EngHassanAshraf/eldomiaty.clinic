import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * `robots.txt`.
 *
 * The previous version allowed everything. That is wrong for a site with:
 *
 * - **Patient areas** — a crawled `/dashboard` or `/profile` URL is a page
 *   that a logged-in patient would see, and it may be indexed with a
 *   patient's name in the title.
 * - **API routes** — a crawled API URL can leak a response body into a
 *   search index, and it wastes crawl budget on endpoints that are not
 *   pages.
 * - **One-time links** — `/reset-password?token=…` must never be crawled.
 *   The token is a bearer credential, and a crawler that follows the link
 *   would consume it.
 *
 * **`/login` and `/register` are deliberately NOT disallowed.** They emit
 * `noindex, follow` metadata instead. A `Disallow` prevents the crawler from
 * fetching the page at all, so it would never read the `noindex` — and a URL
 * that is already indexed stays indexed, because the crawler never
 * re-fetches it to see the change. For an auth route, `noindex` on a
 * crawlable page is the *effective* signal.
 *
 * **robots.txt is advisory, not access control.** The real protections are
 * the middleware (`src/middleware.ts`) and `requireAdmin`
 * (`src/lib/auth/request.ts`). This file exists so a crawler does not waste
 * its budget, and so it does not index a page it has no business indexing.
 *
 * The known limitation of this policy: a private URL that is **already**
 * indexed will **not** be de-indexed by it, because the crawler never
 * re-fetches a disallowed URL to read its `noindex`. Removing such a URL
 * from an index requires a manual request to the search engine.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Private, authenticated areas.
          "/api/",
          "/dashboard",
          "/files",
          "/profile",
          "/settings",
          "/payment",
          "/maintenance",
          // One-time links. A crawler following these would consume a
          // single-use credential.
          "/reset-password",
          "/verify-email",
          // `/forgot-password` is a form, not a one-time link, but it is
          // credential-adjacent and carries no indexable content.
          "/forgot-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
