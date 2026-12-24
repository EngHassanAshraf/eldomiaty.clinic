import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma/client';
import { headers } from 'next/headers';
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '@/lib/locale-server';
import { parseLocale } from '@/lib/locale';
import { UI } from '@/lib/i18n';
import ArticleBody from '@/components/ArticleBody';
import { notFound } from 'next/navigation';
import { permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';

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

  const hasEnglish = Boolean(article.bodyEn);
  const title =
    locale === 'en' && article.titleEn ? article.titleEn : article.titleAr;
  const description =
    locale === 'en'
      ? (article.excerptEn ?? article.excerptAr ?? undefined)
      : (article.excerptAr ?? article.excerptEn ?? undefined);

  const base = 'https://eldomiaty.clinic';
  const cleanUrl = `${base}/articles/${article.slug}`;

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
      ...(article.coverImageUrl ? { images: [{ url: article.coverImageUrl, alt: title }] } : {}),
    },
    twitter: {
      card: article.coverImageUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(article.coverImageUrl ? { images: [article.coverImageUrl] } : {}),
    },
  };
}

export default async function ArticlePage({ params, searchParams }: RouteProps) {
  const { id } = await params;
  const { lang } = await searchParams;

  const headersList = await headers();
  const locale = await resolveRequestLocale(
    new URLSearchParams(lang ? `lang=${lang}` : ''),
    headersList.get('accept-language')
  );

  const article = await findArticle(id);

  if (!article) {
    notFound();
  }

  // **The canonical redirects.**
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

  const isEnglish = locale === 'en' && Boolean(article.bodyEn);
  const title = isEnglish && article.titleEn ? article.titleEn : article.titleAr;
  const excerpt = isEnglish
    ? (article.excerptEn ?? article.excerptAr)
    : (article.excerptAr ?? article.excerptEn);
  const body = isEnglish && article.bodyEn ? article.bodyEn : article.bodyAr;

  const t = UI[locale];

  return (
    <main className="bg-section-a section-padding">
      <article className="max-w-3xl mx-auto">
        <nav aria-label={t.breadcrumb} className="mb-6 text-sm text-[#8a6a6a]">
          <Link href="/" className="hover:text-[#e8294a]">
            {t.home}
          </Link>
          <span className="mx-2">/</span>
          <Link href="/articles" className="hover:text-[#e8294a]">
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
          {article.publishedAt ? (
            <p className="mt-2 text-sm text-[#8a6a6a]" dir="ltr">
              {new Date(article.publishedAt).toLocaleDateString(
                locale === 'ar' ? 'ar-EG' : 'en-GB'
              )}
            </p>
          ) : null}
        </header>

        {article.coverImageUrl ? (
          <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden mb-8">
            <Image
              src={article.coverImageUrl}
              alt={title}
              fill
              className="object-cover"
              priority
            />
          </div>
        ) : null}

        <ArticleBody body={body} />

        <footer className="mt-12 pt-6 border-t border-[#fad4db]/60">
          <Link
            href="/articles"
            className="text-[#e8294a] font-semibold hover:underline"
          >
            {t.backToArticles}
          </Link>
        </footer>
      </article>
    </main>
  );
}
