import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma/client';
import { headers } from 'next/headers';
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '@/lib/locale-server';
import { parseLocale } from '@/lib/locale';
import { UI } from '@/lib/i18n';

/**
 * The public article list.
 *
 * **Why this is an async server component:** a crawler must receive the
 * article titles and excerpts in the **first** response. The previous
 * implementation was a `'use client'` component with two hardcoded rows, so
 * a crawler received an empty shell — the articles workstream's entire point
 * is content the crawler can read.
 *
 * **The role branch is gone.** An anonymous visitor and an admin see the
 * **same** list. The admin's management view is a dashboard tab (F7), not a
 * branch on the public page.
 *
 * A database error renders an empty state rather than a Next.js error page —
 * the same fail-open posture the root layout uses for the maintenance check.
 */

const PAGE_SIZE = 12;

const SITE_BASE = 'https://eldomiaty.clinic';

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
    alternates: { canonical },
    openGraph: {
      title,
      description: t.articlesDescription,
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
      type: 'website',
      url: canonical,
    },
    twitter: {
      card: 'summary',
      title,
      description: t.articlesDescription,
    },
  };
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; lang?: string }>;
}) {
  const { page: rawPage, lang } = await searchParams;

  const headersList = await headers();
  const locale = await resolveRequestLocale(
    new URLSearchParams(lang ? `lang=${lang}` : ''),
    headersList.get('accept-language')
  );
  const t = UI[locale];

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
  const isEnglish = locale === 'en';

  return (
    <main className="bg-section-a section-padding">
      <div className="max-w-6xl mx-auto">
        <div className="section-header">
          <span className="badge-primary">{t.articles}</span>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2d1a1a] mt-3 mb-2 tracking-tight">
            {t.articles}
          </h1>
          <div className="divider-primary" />
        </div>

        {articles.length === 0 ? (
          <div className="card-base glass p-10 text-center text-[#8a6a6a]">
            {t.noArticlesYet}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => {
              const title =
                isEnglish && article.titleEn ? article.titleEn : article.titleAr;
              const excerpt = isEnglish
                ? (article.excerptEn ?? article.excerptAr)
                : (article.excerptAr ?? article.excerptEn);

              return (
                <article key={article.id} className="card-base glass overflow-hidden flex flex-col">
                  {article.coverImageUrl ? (
                    <div className="relative w-full h-44 shrink-0">
                      <Image
                        src={article.coverImageUrl}
                        alt={title}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="p-5 flex flex-col flex-1">
                    <h2 className="text-lg font-bold text-[#2d1a1a] leading-snug">
                      <Link href={`/articles/${article.slug}`} className="hover:text-[#e8294a]">
                        {title}
                      </Link>
                    </h2>

                    {excerpt ? (
                      <p className="mt-2 text-sm leading-7 text-[#6b4c4c] flex-1">{excerpt}</p>
                    ) : null}

                    {article.publishedAt ? (
                      <p className="mt-4 text-xs text-[#8a6a6a]" dir="ltr">
                        {new Date(article.publishedAt).toLocaleDateString(
                          isEnglish ? 'en-GB' : 'ar-EG'
                        )}
                      </p>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 ? (
          <nav
            aria-label={t.pagination}
            className="mt-10 flex items-center justify-center gap-2"
          >
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <Link
                key={number}
                href={`/articles?page=${number}`}
                aria-current={number === page ? 'page' : undefined}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold transition-all ${
                  number === page
                    ? 'grad-rose text-white shadow-rose'
                    : 'bg-white/80 text-[#6b4c4c] border border-[#fad4db]/60 hover:border-[#e8294a]/40 hover:text-[#e8294a]'
                }`}
              >
                {number}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
