import type { MetadataRoute } from "next";

/**
 * `sitemap.xml`.
 *
 * **Only the public pages are listed.** A private page in a sitemap is a
 * direct invitation to a crawler, and a private page in a search index
 * discloses a patient's name and their medical file list.
 *
 * The private areas — `/dashboard`, `/profile`, `/settings`, `/payment`,
 * `/files` — and the one-time-link pages are deliberately absent. They are
 * also in `robots.txt`'s disallow list, and their layouts set `noindex`.
 *
 * The three layers are deliberately redundant:
 *
 * 1. `robots.txt` — the crawl hint.
 * 2. The `noindex` metadata on each private layout — what a crawler that
 *    ignores the hint still honours.
 * 3. The middleware — the actual access control.
 *
 * Any one of them can fail without a disclosure; all three together are
 * what make the private areas private.
 */

const BASE_URL = "https://www.eldomiaty-clinic.com";

/**
 * The public pages, with their relative freshness hints.
 *
 * `changeFrequency` and `priority` are hints, not instructions. A wrong
 * hint costs a little crawl budget; a missing private page costs a
 * disclosure.
 */
const PUBLIC_ROUTES: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/articles", changeFrequency: "weekly", priority: 0.8 },
  { path: "/appointments", changeFrequency: "monthly", priority: 0.6 },
  { path: "/login", changeFrequency: "yearly", priority: 0.3 },
  { path: "/register", changeFrequency: "yearly", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  return PUBLIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
