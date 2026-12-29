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
  coverImageAltAr?: string | null;
  coverImageAltEn?: string | null;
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

/**
 * The alt text for an article's cover image: the authored localized alt
 * when present, otherwise the localized title (which is what the image
 * was already announced as before alt fields existed).
 */
export function localizedCoverAlt(
  article: Pick<
    LocalizedArticleFields,
    'titleAr' | 'titleEn' | 'coverImageAltAr' | 'coverImageAltEn'
  >,
  locale: Locale,
): string {
  const alt = locale === 'en' ? article.coverImageAltEn : article.coverImageAltAr;
  const trimmed = alt?.trim();
  return trimmed ? trimmed : localizedTitle(article, locale);
}

export function localizedBody(article: LocalizedArticleFields, locale: Locale): string {
  return locale === 'en' && article.bodyEn ? article.bodyEn : article.bodyAr;
}

/** `ar-EG` / `en-GB` BCP-47 tag for `toLocaleDateString`. */
export function localizedDateTag(locale: Locale): 'ar-EG' | 'en-GB' {
  return locale === 'ar' ? 'ar-EG' : 'en-GB';
}

/**
 * Plain-text excerpt for metadata/JSON-LD when no excerpt was authored.
 * Strips markdown/HTML markers roughly (headings, emphasis, links,
 * images, code ticks, lists) instead of publishing raw markdown into a
 * SERP snippet, collapses whitespace, and truncates at a word boundary
 * to `maxLength` characters. Returns `null` when the body has no text.
 */
export function excerptFromBody(
  body: string,
  maxLength = 160,
): string | null {
  const text = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return null;
  if (text.length <= maxLength) return text;

  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * The description to publish for an article: the authored excerpt when
 * present, otherwise a generated plain-text excerpt from the body in the
 * served locale (falling back to the other language's body).
 */
export function localizedDescription(
  article: LocalizedArticleFields,
  locale: Locale,
): string | undefined {
  const excerpt = localizedExcerpt(article, locale);
  if (excerpt) return excerpt;
  const primary = locale === 'en' ? article.bodyEn : article.bodyAr;
  const fallback = locale === 'en' ? article.bodyAr : article.bodyEn;
  return excerptFromBody(primary ?? '') ?? excerptFromBody(fallback ?? '') ?? undefined;
}
