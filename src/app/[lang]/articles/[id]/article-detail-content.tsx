'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';

import { UI } from '@/lib/i18n';
import { useLocale } from '@/lib/LocaleContext';
import ArticleBody from '@/components/ArticleBody';
import { localizedBody, localizedCoverAlt, localizedDateTag, localizedExcerpt, localizedTitle } from '@/lib/articles-localization';
import { localizedPublicPath } from '@/lib/locale';

/**
 * The visible body of an article detail page.
 *
 * Split from the server page (`src/app/articles/[id]/page.tsx`, which
 * keeps the Prisma fetch, the 404 for drafts, the canonical 308
 * redirects and the metadata) so the article reacts **instantly** to the
 * navbar language switcher — the switcher only flips React state +
 * cookie + `?lang=` with no server round-trip, so a server-rendered body
 * would stay frozen in the rendered language until the next navigation.
 * Same pattern as the custom 404 body (`src/app/not-found-content.tsx`).
 *
 * The server still decides *whether* an English variant may be shown at
 * all (the `?lang=en` without `bodyEn` 308 happens server-side); this
 * component only picks fields for the current client locale, falling
 * back to Arabic exactly like the server picks did. Props are plain
 * serializable data (dates as ISO strings).
 *
 * No hydration flash in practice: the root layout passes the
 * server-resolved locale as `initialLocale`, which is also this
 * component's first client value, so SSR output and first client render
 * already agree.
 */
export interface ArticleDetailArticle {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string | null;
  excerptAr: string | null;
  excerptEn: string | null;
  bodyAr: string;
  bodyEn: string | null;
  coverImageUrl: string | null;
  coverImageAltAr?: string | null;
  coverImageAltEn?: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
}

export default function ArticleDetailContent({ article }: { article: ArticleDetailArticle }) {
  const { locale } = useLocale();
  const t = UI[locale];

  // Count this view once per mount. The server never increments during
  // render (double-counts + crawler inflation); the beacon route drops
  // bots and rate-limits per IP. Fire-and-forget: no response is read.
  useEffect(() => {
    try {
      navigator.sendBeacon(`/api/articles/${encodeURIComponent(article.id)}/view`);
    } catch {
      // Best-effort telemetry only — never surface a counter failure.
    }
  }, [article.id]);

  const title = localizedTitle(article, locale);
  const excerpt = localizedExcerpt(article, locale);
  const body = localizedBody(article, locale);

  return (
    <main className="bg-section-a section-padding">
      <article className="max-w-3xl mx-auto">
        <nav aria-label={t.breadcrumb} className="mb-6 text-sm text-[#8a6a6a]">
          <Link href={localizedPublicPath('/', locale)} className="hover:text-[#e8294a]">
            {t.home}
          </Link>
          <span className="mx-2">/</span>
          <Link href={localizedPublicPath('/articles', locale)} className="hover:text-[#e8294a]">
            {t.articles}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-[#4a3232]">{title}</span>
        </nav>

        <header className="mb-8">
          <span className="badge-primary">{t.articles}</span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {title}
          </h1>
          {excerpt ? (
            <p className="mt-3 text-base leading-8 text-[#6b4c4c]">{excerpt}</p>
          ) : null}
          <p className="mt-2 text-sm text-[#8a6a6a]">
            {t.articleAuthor}
            {article.publishedAt ? (
              <>
                {' · '}
                {t.articlePublishedOn}{' '}
                <time dateTime={article.publishedAt}>
                  {new Date(article.publishedAt).toLocaleDateString(localizedDateTag(locale))}
                </time>
              </>
            ) : null}
            {article.updatedAt && article.updatedAt !== article.publishedAt ? (
              <>
                {' · '}
                {t.articleUpdatedOn}{' '}
                <time dateTime={article.updatedAt}>
                  {new Date(article.updatedAt).toLocaleDateString(localizedDateTag(locale))}
                </time>
              </>
            ) : null}
          </p>
        </header>

        {article.coverImageUrl ? (
          <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden mb-8">
            <Image
              src={article.coverImageUrl}
              alt={localizedCoverAlt(article, locale)}
              fill
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
              priority
            />
          </div>
        ) : null}

        <ArticleBody body={body} />

        <footer className="mt-12 pt-6 border-t border-[#fad4db]/60">
          <Link
            href={localizedPublicPath('/articles', locale)}
            className="text-[#e8294a] font-semibold hover:underline"
          >
            {t.backToArticles}
          </Link>
        </footer>
      </article>
    </main>
  );
}
