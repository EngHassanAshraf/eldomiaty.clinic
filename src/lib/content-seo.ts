import type { Metadata } from 'next';
import type { Locale } from './i18n';
import { SITE_URL } from './site';

/**
 * Shared metadata + breadcrumb JSON-LD for the static content pages
 * (services, branches, legal). The URL path passed in is unprefixed
 * (`/services/icsi`); every emitted URL carries the locale prefix, and
 * canonical/alternates always describe the current locale's page.
 */

export function absolute(path: string, locale: Locale): string {
  return `${SITE_URL}/${locale}${path === '/' ? '' : path}`;
}

export function contentMetadata({
  locale,
  title,
  description,
  path,
}: {
  locale: Locale;
  title: string;
  description: string;
  path: string;
}): Metadata {
  const canonical = absolute(path, locale);
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ar: absolute(path, 'ar'),
        en: absolute(path, 'en'),
        'x-default': absolute(path, 'ar'),
      },
    },
    openGraph: {
      title,
      description,
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
      type: 'website',
      url: canonical,
      images: [
        {
          url: `${SITE_URL}/images/og-default.jpg`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${SITE_URL}/images/og-default.jpg`],
    },
  };
}

export interface BreadcrumbInput {
  name: string;
  /** Unprefixed public path ('' for the homepage). */
  path: string;
}

/** BreadcrumbList JSON-LD mirroring the visible trail, in `locale`. */
export function breadcrumbJsonLd(locale: Locale, items: BreadcrumbInput[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absolute(item.path, locale),
    })),
  };
}

export function jsonLdScript(graph: unknown[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
