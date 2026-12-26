import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma/client";
import { SITE_URL } from "@/lib/site";

/**
 * `sitemap.xml`.
 *
 * **Only public, indexable pages are listed.** A private page in a sitemap is a
 * direct invitation to a crawler, and a private page in a search index
 * discloses a patient's name and their medical file list.
 *
 * The private areas — `/dashboard`, `/profile`, `/settings`, `/payment`,
 * `/files` — and the one-time-link pages are deliberately absent. They are
 * also in `robots.txt`'s disallow list, and their layouts set `noindex`.
 *
 * `/appointments` is public but has no indexable content yet (it is a
 * coming-soon shell), so it is excluded here and marked `noindex` in its
 * layout. `/login` and `/register` are also excluded: they are intentionally
 * not indexed, even though they are publicly reachable.
 *
 * Every published article is listed dynamically, using its real `updatedAt`
 * as `lastModified`, so the sitemap reflects edits without a rebuild.
 *
 * Language alternates (ar/en) are included for articles that have an English
 * body, so search engines can discover the language variants.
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

const BASE_URL = SITE_URL;

/**
 * The public pages that do not depend on the database.
 *
 * `/appointments`, `/login`, and `/register` are omitted on purpose: the
 * first has no indexable content, and the latter two are intentionally
 * unindexed. See the file header for the reason for each.
 */
const PUBLIC_ROUTES: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/articles", changeFrequency: "weekly", priority: 0.8 },
];

/**
 * Render the sitemap at request time so newly published articles appear
 * without a rebuild. If the database is unavailable, fall back to the
 * static public routes instead of returning a 500.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries = PUBLIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    // Static routes are stable, so omit lastModified rather than reporting
    // the request time (which would look like constant content changes).
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const articles = await prisma.article.findMany({
      where: { isPublished: true },
      select: { slug: true, titleEn: true, bodyEn: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    const articleEntries: MetadataRoute.Sitemap = articles.map((article) => ({
      url: `${BASE_URL}/articles/${article.slug}`,
      lastModified: article.updatedAt,
      changeFrequency: "monthly",
      priority: 0.7,
    }));

    // Language alternates: add a `?lang=en` entry for articles that have an
    // English body, so search engines can discover the language variant.
    const languageEntries: MetadataRoute.Sitemap = articles
      .filter((a) => a.bodyEn)
      .map((article) => ({
        url: `${BASE_URL}/articles/${article.slug}?lang=en`,
        lastModified: article.updatedAt,
        changeFrequency: "monthly",
        priority: 0.5,
      }));

    return [...staticEntries, ...articleEntries, ...languageEntries];
  } catch (error) {
    console.error("sitemap: failed to load published articles", error);
    return staticEntries;
  }
}
