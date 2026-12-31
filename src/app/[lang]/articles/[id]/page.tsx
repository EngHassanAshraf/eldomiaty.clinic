import { prisma } from '@/lib/prisma/client';
import { UI, type Locale } from '@/lib/i18n';
import { hasEnglishBody, localizedCoverAlt, localizedDescription, localizedTitle } from '@/lib/articles-localization';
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
  params: Promise<{ lang: string; id: string }>;
}

/** Absolute article URL under a locale prefix. */
function articleUrl(locale: Locale, slug: string): string {
  return `${SITE_URL}/${locale}/articles/${slug}`;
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
      coverImageAltAr: true,
      coverImageAltEn: true,
      publishedAt: true,
      updatedAt: true,
      viewCount: true,
    },
  });
}

export async function generateMetadata({
  params,
}: RouteProps): Promise<Metadata> {
  const { lang, id } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';

  const article = await findArticle(id);

  // `generateMetadata` must not throw on a missing article — it returns
  // minimal metadata instead.
  if (!article) {
    return { title: 'Article', robots: { index: false, follow: false } };
  }

  const hasEnglish = hasEnglishBody(article);
  const title = localizedTitle(article, locale);
  const description = localizedDescription(article, locale);

  const base = SITE_URL;
  const cleanUrl = articleUrl(locale, article.slug);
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
        ar: articleUrl('ar', article.slug),
        // The English variant exists **only** when there is an English
        // body. Advertising a variant that redirects is worse than not
        // advertising it. (New articles always have one — the columns
        // are NOT NULL — this guards any legacy empty body.)
        ...(hasEnglish ? { en: articleUrl('en', article.slug) } : {}),
        // x-default for undefined / unmatched locales.
        "x-default": articleUrl('ar', article.slug),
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
      images: [{ url: ogImage, alt: localizedCoverAlt(article, locale) }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ArticlePage({ params }: RouteProps) {
  const { lang, id } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';

  const article = await findArticle(id);

  if (!article) {
    notFound();
  }

  // The English variant of a legacy article without an English body
  // does not exist, so `/en/articles/<slug>` permanently redirects to
  // the Arabic canonical instead of serving Arabic under an /en/ URL.
  if (locale === 'en' && !article.bodyEn) {
    permanentRedirect(`/ar/articles/${article.slug}`);
  }

  // The visible body renders client-side from `useLocale()` (derived
  // from the URL prefix) so it follows the navbar switcher instantly
  // (see ArticleDetailContent). Dates cross the server/client boundary
  // as ISO strings.
  const cleanUrl = articleUrl(locale, article.slug);
  const ogImage =
    resolveArticleCoverUrl(article.coverImageUrl) ??
    `${SITE_URL}/images/og-default.jpg`;
  const articleNode = {
    "@type": "Article",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": cleanUrl,
    },
    headline: localizedTitle(article, locale),
    // ogImage is always a resolved public URL (storage path converted,
    // legacy values passed through, default share image otherwise) —
    // never a raw storage path, never null. The caption mirrors the
    // visible cover alt (authored alt, else the localized title).
    image: [
      {
        "@type": "ImageObject",
        url: ogImage,
        ...(article.coverImageUrl
          ? { caption: localizedCoverAlt(article, locale) }
          : {}),
      },
    ],
    datePublished: article.publishedAt?.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    inLanguage: locale,
    author: {
      "@type": "Person",
      "@id": `${SITE_URL}/#doctor`,
      name: "د. محمد الدمياطي",
      url: `${SITE_URL}/${locale}`,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#clinic`,
      name: "عيادة دكتور محمد الدمياطي",
      url: `${SITE_URL}/${locale}`,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/new-logo.png`,
      },
    },
    ...(localizedDescription(article, locale)
      ? { description: localizedDescription(article, locale) }
      : {}),
  };

  // Mirrors the visible breadcrumb (home › articles › title) in the
  // page's own locale — prefixed URLs only, no `?lang=`, no redirects.
  const t = UI[locale];
  const breadcrumbList = {
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: t.home,
        item: `${SITE_URL}/${locale}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: t.articles,
        item: `${SITE_URL}/${locale}/articles`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: localizedTitle(article, locale),
        item: cleanUrl,
      },
    ],
  };

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@graph": [articleNode, breadcrumbList],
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
        coverImageAltAr: article.coverImageAltAr,
        coverImageAltEn: article.coverImageAltEn,
          publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
          updatedAt: article.updatedAt.toISOString(),
        }}
      />
    </>
  );
}
