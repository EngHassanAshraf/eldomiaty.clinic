import type { Locale } from './i18n';

/**
 * Pure localized-field picks shared by the server article pages
 * (metadata) and their client bodies.
 *
 * The rule (unchanged from the original server-only implementation):
 * English is preferred only when the visitor's locale is English **and**
 * an English variant exists; otherwise Arabic — the clinic's primary
 * language — is the fallback. For the body, the English variant exists
 * only when `bodyEn` is non-empty; that existence question is also what
 * drives the canonical redirects and the `hreflang` alternates, so it
 * lives here once: `hasEnglishBody`.
 */

export interface LocalizedArticleFields {
  titleAr: string;
  titleEn: string | null;
  excerptAr: string | null;
  excerptEn: string | null;
  bodyAr: string;
  bodyEn: string | null;
}

export function hasEnglishBody(article: Pick<LocalizedArticleFields, 'bodyEn'>): boolean {
  return Boolean(article.bodyEn);
}

export function localizedTitle(
  article: Pick<LocalizedArticleFields, 'titleAr' | 'titleEn'>,
  locale: Locale,
): string {
  return locale === 'en' && article.titleEn ? article.titleEn : article.titleAr;
}

export function localizedExcerpt(
  article: Pick<LocalizedArticleFields, 'excerptAr' | 'excerptEn'>,
  locale: Locale,
): string | null {
  return locale === 'en'
    ? (article.excerptEn ?? article.excerptAr)
    : (article.excerptAr ?? article.excerptEn);
}

export function localizedBody(article: LocalizedArticleFields, locale: Locale): string {
  return locale === 'en' && article.bodyEn ? article.bodyEn : article.bodyAr;
}

/** `ar-EG` / `en-GB` BCP-47 tag for `toLocaleDateString`. */
export function localizedDateTag(locale: Locale): 'ar-EG' | 'en-GB' {
  return locale === 'ar' ? 'ar-EG' : 'en-GB';
}
