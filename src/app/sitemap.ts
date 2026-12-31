import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma/client";
import { SITE_URL } from "@/lib/site";
import { BRANCH_SLUG_LIST, SERVICE_SLUG_LIST } from "@/lib/content-pages";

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
 * Public pages are locale-prefixed (`/ar/…`, `/en/…`): each route emits
 * both variants with `alternates.languages` (x-default = ar). The columns
 * are NOT NULL, so every article has an English variant; the bodyEn check
 * below only guards a hypothetical legacy empty body, whose /en/ URL
 * would redirect to /ar/ and must not be advertised.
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
  { path: "/services", changeFrequency: "monthly", priority: 0.8 },
  { path: "/branches", changeFrequency: "monthly", priority: 0.8 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
];

/** Per-service and per-branch landing pages, in both locales. */
const CONTENT_ROUTES: MetadataRoute.Sitemap = [
  ...SERVICE_SLUG_LIST.map(slug => `/services/${slug}`),
  ...BRANCH_SLUG_LIST.map(slug => `/branches/${slug}`),
].flatMap(path =>
  localizedEntries(path, { changeFrequency: "monthly", priority: 0.7 }),
);

/** Both locale variants of a public path, cross-linked via alternates. */
function localizedEntries(
  path: string,
  rest: Pick<MetadataRoute.Sitemap[number], 'lastModified' | 'changeFrequency' | 'priority'>,
): MetadataRoute.Sitemap {
  const ar = `${BASE_URL}/ar${path}`;
  const en = `${BASE_URL}/en${path}`;
  const languages = { ar, en, 'x-default': ar };
  return [
    { url: ar, alternates: { languages }, ...rest },
    { url: en, alternates: { languages }, ...rest },
  ];
}

/**
 * Render the sitemap at request time so newly published articles appear
 * without a rebuild. If the database is unavailable, fall back to the
 * static public routes instead of returning a 500.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_ROUTES.flatMap((route) =>
    // Static routes are stable, so omit lastModified rather than reporting
    // the request time (which would look like constant content changes).
    localizedEntries(route.path, {
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    }),
  );

  try {
    const articles = await prisma.article.findMany({
      where: { isPublished: true },
      select: { slug: true, bodyEn: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    const articleEntries: MetadataRoute.Sitemap = articles.flatMap((article) => {
      const path = `/articles/${article.slug}`;
      const both = localizedEntries(path, {
        lastModified: article.updatedAt,
        changeFrequency: "monthly",
        priority: 0.7,
      });
      // Legacy guard: no English body ⇒ no English entry (see header).
      return article.bodyEn ? both : both.slice(0, 1);
    });

    return [...staticEntries, ...CONTENT_ROUTES, ...articleEntries];
  } catch (error) {
    console.error("sitemap: failed to load published articles", error);
    return [...staticEntries, ...CONTENT_ROUTES];
  }
}
