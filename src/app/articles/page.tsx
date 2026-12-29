import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma/client';
import { headers } from 'next/headers';
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '@/lib/locale-server';
import { parseLocale } from '@/lib/locale';
import { UI } from '@/lib/i18n';
import ArticlesListContent from './articles-list-content';
import { resolveArticleCoverUrl } from '@/lib/storage/article-covers';
import { SITE_URL } from '@/lib/site';

/**
 * The public article list.
 *
 * **Why the fetch stays here:** a crawler must receive the article titles
 * and excerpts in the **first** response. The previous implementation was
 * a `'use client'` component with two hardcoded rows, so a crawler
 * received an empty shell — the articles workstream's entire point is
 * content the crawler can read. This server component keeps the Prisma
 * fetch (SSR, first response) and hands plain data to
 * `ArticlesListContent`, a client component that renders the visible
 * list in the current locale and reacts instantly to the navbar language
 * switcher (which flips React state + cookie with no server round-trip).
 * The initial locale comes from the root layout's `initialLocale`, so
 * SSR output and first client render agree — no hydration flash.
 *
 * **The role branch is gone.** An anonymous visitor and an admin see the
 * **same** list. The admin's management view is a dashboard tab (F7), not a
 * branch on the public page.
 *
 * A database error renders an empty state rather than a Next.js error page —
 * the same fail-open posture the root layout uses for the maintenance check.
 */

const PAGE_SIZE = 12;

const SITE_BASE = SITE_URL;

/**
 * Index metadata for the article list. Previously this page inherited the
 * homepage title/description on every paginated view (duplicate-title
 * cannibalization). Now each page gets a unique title, a self-referencing
 * canonical (`/articles` for page 1, `/articles?page=N` after that — the
 * same URL shape the pagination links below already emit), and the
 * locale-resolved OG/Twitter block shared with the root layout.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; lang?: string }>;
}): Promise<Metadata> {
  const { page: rawPage, lang } = await searchParams;
  const headersList = await headers();
  const locale =
    parseLocale(headersList.get(LOCALE_REQUEST_HEADER)) ??
    (await resolveRequestLocale(
      new URLSearchParams(lang ? `lang=${lang}` : ''),
      headersList.get('accept-language'),
    ));
  const t = UI[locale];

  const parsed = Number.parseInt(rawPage ?? '1', 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  const canonical = page > 1 ? `${SITE_BASE}/articles?page=${page}` : `${SITE_BASE}/articles`;
  const title =
    page > 1 ? t.articlesPageTitle.replace('{page}', String(page)) : t.articlesTitle;

  return {
    title,
    description: t.articlesDescription,
    alternates: {
      canonical,
      languages: {
        ar: page > 1 ? `${SITE_BASE}/articles?page=${page}` : `${SITE_BASE}/articles`,
        en: page > 1 ? `${SITE_BASE}/articles?page=${page}&lang=en` : `${SITE_BASE}/articles?lang=en`,
        "x-default": page > 1 ? `${SITE_BASE}/articles?page=${page}` : `${SITE_BASE}/articles`,
      },
    },
    openGraph: {
      title,
      description: t.articlesDescription,
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
      type: 'website',
      url: canonical,
      images: [
        {
          url: `${SITE_BASE}/images/og-default.jpg`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: t.articlesDescription,
      images: [`${SITE_BASE}/images/og-default.jpg`],
    },
  };
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; lang?: string }>;
}) {
  const { page: rawPage } = await searchParams;

  const parsedPage = Number.parseInt(rawPage ?? '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  let articles: {
    id: string;
    slug: string;
    titleAr: string;
    titleEn: string | null;
    excerptAr: string | null;
    excerptEn: string | null;
    coverImageUrl: string | null;
    publishedAt: Date | null;
  }[] = [];
  let total = 0;

  try {
    // Only published articles are queried, and the filter is **server-side**.
    const [rows, count] = await Promise.all([
      prisma.article.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          slug: true,
          titleAr: true,
          titleEn: true,
          excerptAr: true,
          excerptEn: true,
          coverImageUrl: true,
          publishedAt: true,
        },
      }),
      prisma.article.count({ where: { isPublished: true } }),
    ]);
    articles = rows;
    total = count;
  } catch {
    // A database error renders the empty state, not a 500.
    articles = [];
    total = 0;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Dates cross the server/client boundary as ISO strings; the visible
  // list renders client-side from `useLocale()` (see ArticlesListContent).
  return (
    <ArticlesListContent
      articles={articles.map((a) => ({
        ...a,
        coverImageUrl: resolveArticleCoverUrl(a.coverImageUrl),
        publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
      }))}
      totalPages={totalPages}
      currentPage={page}
    />
  );
}
