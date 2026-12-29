import { prisma } from '@/lib/prisma/client';
import { headers } from 'next/headers';
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '@/lib/locale-server';
import { parseLocale } from '@/lib/locale';
import { hasEnglishBody, localizedDescription, localizedTitle } from '@/lib/articles-localization';
import { notFound } from 'next/navigation';
import { permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import ArticleDetailContent from './article-detail-content';
import { SITE_URL } from '@/lib/site';
import { resolveArticleCoverUrl } from '@/lib/storage/article-covers';

/**
 * The public article detail page.
 *
 * **Why this is a server component:** a crawler must receive the article's
 * text in the first response. A client-side fetch would serve a shell.
 *
 * **Why the redirects are 308 and not 301:** the canonical URL depends on
 * the database — whether an English body exists is a data question, and a
 * static `next.config.ts` redirect cannot express it. A 308 is also
 * *permanent* in the right sense here: the canonical form of a URL does not
 * change, so it should be cached as such.
 *
 * **Why an unpublished article 404s:** a 200 for a draft would publish
 * unreviewed medical content. A 404 is the correct crawler signal, and it is
 * the only correct answer for a patient who follows a draft link.
 */

const _PAGE_SIZE = 12;

interface RouteProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}

/**
 * Resolves the article by slug, falling back to the cuid.
 */
async function findArticle(id: string) {
  return prisma.article.findFirst({
    where: {
      isPublished: true,
      OR: [{ slug: id }, { id }],
    },
    select: {
      id: true,
      slug: true,
      titleAr: true,
      titleEn: true,
      excerptAr: true,
      excerptEn: true,
      bodyAr: true,
      bodyEn: true,
      coverImageUrl: true,
      publishedAt: true,
      updatedAt: true,
      viewCount: true,
    },
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: RouteProps): Promise<Metadata> {
  const { id } = await params;
  const { lang } = await searchParams;

  const article = await findArticle(id);

  // `generateMetadata` must not throw on a missing article — it returns
  // minimal metadata instead.
  if (!article) {
    return { title: 'Article', robots: { index: false, follow: false } };
  }

  const headersList = await headers();
  const locale =
    parseLocale(headersList.get(LOCALE_REQUEST_HEADER)) ??
    (await resolveRequestLocale(
      new URLSearchParams(lang ? `lang=${lang}` : ''),
      headersList.get('accept-language')
    ));

  const hasEnglish = hasEnglishBody(article);
  const title = localizedTitle(article, locale);
  const description = localizedDescription(article, locale);

  const base = SITE_URL;
  const cleanUrl = `${base}/articles/${article.slug}`;
  // Cover image when authored (stored paths resolve to public URLs),
  // otherwise the shared default so every article shares with a large
  // card instead of a text-only snippet.
  const ogImage =
    resolveArticleCoverUrl(article.coverImageUrl) ??
    `${base}/images/og-default.jpg`;

  return {
    title,
    description,
    alternates: {
      canonical: cleanUrl,
      languages: {
        ar: cleanUrl,
        // The English variant exists **only** when there is an English body.
        // Advertising a language variant that 404s is worse than not
        // advertising it.
        ...(hasEnglish ? { en: `${cleanUrl}?lang=en` } : {}),
        // x-default for undefined / unmatched locales.
        "x-default": cleanUrl,
      },
    },
    openGraph: {
      type: 'article',
      title,
      description,
      url: cleanUrl,
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
      images: [{ url: ogImage, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ArticlePage({ params, searchParams }: RouteProps) {
  const { id } = await params;
  const { lang } = await searchParams;

  const headersList = await headers();
  const locale =
    parseLocale(headersList.get(LOCALE_REQUEST_HEADER)) ??
    (await resolveRequestLocale(
      new URLSearchParams(lang ? `lang=${lang}` : ''),
      headersList.get('accept-language'),
    ));

  const article = await findArticle(id);

  if (!article) {
    notFound();
  }

  // **The canonical redirects.** (Unchanged server-side decisions.)
  //
  // `?lang=ar` is the default, so it redirects to the clean URL.
  if (lang === 'ar') {
    permanentRedirect(`/articles/${article.slug}`);
  }

  // `?lang=en` without an English body redirects to the clean URL, because
  // the English variant does not exist.
  if (lang === 'en' && !article.bodyEn) {
    permanentRedirect(`/articles/${article.slug}`);
  }

  // The visible body renders client-side from `useLocale()` so it follows
  // the navbar switcher instantly (see ArticleDetailContent). Dates cross
  // the server/client boundary as ISO strings.
  const cleanUrl = `${SITE_URL}/articles/${article.slug}`;
  const ogImage =
    resolveArticleCoverUrl(article.coverImageUrl) ??
    `${SITE_URL}/images/og-default.jpg`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": locale === "en" && article.bodyEn ? `${cleanUrl}?lang=en` : cleanUrl,
    },
    headline: localizedTitle(article, locale),
    image: [{ "@type": "ImageObject", url: ogImage }],
    datePublished: article.publishedAt?.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    inLanguage: locale === "en" ? "en" : "ar-EG",
    author: {
      "@type": "Person",
      "@id": `${SITE_URL}/#doctor`,
      name: "د. محمد الدمياطي",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#clinic`,
      name: "عيادة دكتور محمد الدمياطي",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/new-logo.png`,
      },
    },
    ...(localizedDescription(article, locale)
      ? { description: localizedDescription(article, locale) }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <ArticleDetailContent
        article={{
        id: article.id,
        slug: article.slug,
        titleAr: article.titleAr,
        titleEn: article.titleEn,
        excerptAr: article.excerptAr,
        excerptEn: article.excerptEn,
        bodyAr: article.bodyAr,
        bodyEn: article.bodyEn,
        coverImageUrl: resolveArticleCoverUrl(article.coverImageUrl),
          publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
          updatedAt: article.updatedAt.toISOString(),
        }}
      />
    </>
  );
}
