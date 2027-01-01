'use client';

import Link from 'next/link';
import Image from 'next/image';

import { UI } from '@/lib/i18n';
import { useLocale } from '@/lib/LocaleContext';
import { localizedCoverAlt, localizedDateTag, localizedExcerpt, localizedTitle } from '@/lib/articles-localization';
import { localizedPublicPath } from '@/lib/locale';

/**
 * The visible body of the public article list.
 *
 * Split from the server page (`src/app/articles/page.tsx`, which keeps
 * the Prisma fetch, fail-open empty state and metadata) so the list
 * reacts **instantly** to the navbar language switcher — the switcher
 * only flips React state + cookie + `?lang=` with no server round-trip,
 * so a server-rendered list would stay frozen in the language the server
 * rendered until the next navigation. Same pattern as the custom 404
 * body (`src/app/not-found-content.tsx`).
 *
 * No hydration flash in practice: the root layout passes the
 * server-resolved locale as `initialLocale`, which is also this
 * component's first client value, so SSR output and first client render
 * already agree.
 *
 * Props are plain serializable data (dates as ISO strings) fetched by
 * the server component; the localized picks live in
 * `src/lib/articles-localization.ts`, shared with the server metadata.
 */
export interface ArticlesListArticle {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string | null;
  excerptAr: string | null;
  excerptEn: string | null;
  coverImageUrl: string | null;
  coverImageAltAr?: string | null;
  coverImageAltEn?: string | null;
  publishedAt: string | null;
}

interface ArticlesListContentProps {
  articles: ArticlesListArticle[];
  totalPages: number;
  currentPage: number;
}

export default function ArticlesListContent({ articles, totalPages, currentPage }: ArticlesListContentProps) {
  const { locale } = useLocale();
  const t = UI[locale];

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
              const title = localizedTitle(article, locale);
              const excerpt = localizedExcerpt(article, locale);

              return (
                <article key={article.id} className="card-base glass overflow-hidden flex flex-col">
                  {article.coverImageUrl ? (
                    <div className="relative w-full h-44 shrink-0">
                      <Image
                        src={article.coverImageUrl}
                        alt={localizedCoverAlt(article, locale)}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="p-5 flex flex-col flex-1">
                    <h2 className="text-lg font-bold text-[#2d1a1a] leading-snug">
                      <Link href={localizedPublicPath(`/articles/${article.slug}`, locale)} className="hover:text-[#C2185B]">
                        {title}
                      </Link>
                    </h2>

                    {excerpt ? (
                      <p className="mt-2 text-sm leading-7 text-[#6b4c4c] flex-1">{excerpt}</p>
                    ) : null}

                    {article.publishedAt ? (
                      <p className="mt-4 text-xs text-[#8a6a6a]" dir="ltr">
                        {new Date(article.publishedAt).toLocaleDateString(localizedDateTag(locale))}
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
                href={localizedPublicPath(`/articles?page=${number}`, locale)}
                aria-current={number === currentPage ? 'page' : undefined}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold transition-all ${
                  number === currentPage
                    ? 'grad-rose text-white shadow-rose'
                    : 'bg-white/80 text-[#6b4c4c] border border-[#fad4db]/60 hover:border-[#e8294a]/40 hover:text-[#C2185B]'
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
