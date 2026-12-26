/**
 * Article input validation.
 *
 * One module for every article write path, so the admin UI and the API
 * enforce the same rules. The rules are stated here rather than derived from
 * a schema, because the API and the form both need named field errors —
 * a schema library that only says "invalid" is not enough for a form.
 *
 * **Validation returns errors, it never throws.** A validator that throws
 * turns a bad request into a 500.
 */

import { SITE_HOST } from "../site";

export interface ArticleFieldErrors {
  titleAr?: string;
  titleEn?: string;
  excerptAr?: string;
  excerptEn?: string;
  bodyAr?: string;
  bodyEn?: string;
  slug?: string;
  coverImageUrl?: string;
  isPublished?: string;
}

export interface ArticleInput {
  titleAr: string;
  titleEn?: string | null;
  excerptAr?: string | null;
  excerptEn?: string | null;
  bodyAr: string;
  bodyEn?: string | null;
  slug?: string | null;
  coverImageUrl?: string | null;
  isPublished: boolean;
}

export interface ParseArticleResult {
  ok: boolean;
  errors: ArticleFieldErrors;
  data?: ArticleInput;
}

const MAX_TITLE_LENGTH = 300;
const MAX_EXCERPT_LENGTH = 600;
const MAX_SLUG_LENGTH = 200;
const MAX_COVER_URL_LENGTH = 1024;

/** The clinic's own host. A cover image from anywhere else is rejected. */
export const ALLOWED_COVER_HOST = SITE_HOST;

const SLUG_PATTERN = /^[a-z0-9-]{3,200}$/;

/**
 * Whether a cover image URL is allowed.
 *
 * Only the clinic's own host or a root-relative path. Anything else is
 * rejected because `next/image` would fail at render time, and because an
 * admin should not be able to point the site's content at a third-party
 * image host.
 */
export function isAllowedCoverUrl(value: string): boolean {
  const trimmed = value.trim();

  if (trimmed.startsWith("/")) {
    // A root-relative path. It must not be a protocol-relative URL
    // (`//evil.com`), which is absolute in disguise.
    return !trimmed.startsWith("//");
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }

  if (url.protocol !== "https:") return false;
  if (url.hostname !== ALLOWED_COVER_HOST) return false;

  return true;
}

/**
 * Turns a title into a slug.
 *
 * No new dependency: the rules are lowercase, strip accents, replace
 * non-alphanumerics with `-`, and fall back to a short random token when
 * the source is entirely non-Latin.
 *
 * The Arabic fallback matters: every Arabic title would otherwise slugify to
 * an empty string, and every Arabic article would need a hand-written slug.
 */
export function slugify(source: string): string {
  const normalized = source
    .normalize("NFKD")
    // Strip the combining marks that `NFKD` split off.
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

  if (normalized.length >= 3 && /[a-z]/.test(normalized)) return normalized;

  // The source was entirely non-Latin (Arabic, for instance). Fall back to a
  // short random token so the slug is still unique and still URL-safe.
  const random = Math.random().toString(36).slice(2, 10);
  return `article-${random}`;
}

/**
 * Appends a numeric suffix until the slug is free.
 *
 * `slugExists` is a predicate, so this module does not need the database and
 * the caller controls the transaction.
 */
export async function uniqueSlug(
  base: string,
  slugExists: (candidate: string) => Promise<boolean>,
  maxAttempts = 20,
): Promise<string> {
  // The root is truncated so that **every** candidate fits the column: the
  // longest suffix is `-999999` (7 characters), and the random fallback is
  // `-abcdef` (7 characters).
  const root = base.slice(0, MAX_SLUG_LENGTH - 7);

  if (!(await slugExists(base))) return base;

  for (let suffix = 2; suffix <= maxAttempts; suffix += 1) {
    const candidate = `${root}-${suffix}`;
    if (!(await slugExists(candidate))) return candidate;
  }

  // Every numeric suffix was taken. Fall back to a random token.
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = `${root}-${Math.random().toString(36).slice(2, 8)}`;
    if (!(await slugExists(candidate))) return candidate;
  }

  throw new Error("Could not find a free slug");
}

/**
 * Whether a slug was generated automatically from the English title (or is
 * the random fallback used for Arabic-only titles), as opposed to one the
 * admin typed by hand. Only auto slugs are allowed to follow a title change.
 */
export function isAutoSlug(slug: string, titleEn: string | null): boolean {
  if (/^article-[a-z0-9]{6,8}$/.test(slug)) return true;
  if (!titleEn) return false;
  const base = slugify(titleEn);
  return (
    slug === base || new RegExp(`^${base}-([0-9]+|[a-z0-9]{6})$`).test(slug)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validates an article payload.
 *
 * @param body    The untrusted payload.
 * @param options `partial` for a PATCH, where absent fields are left alone.
 */
export function parseArticleInput(
  body: unknown,
  options: { partial?: boolean } = {},
): ParseArticleResult {
  const errors: ArticleFieldErrors = {};

  if (typeof body !== "object" || body === null) {
    return {
      ok: false,
      errors: { titleAr: "Invalid payload", bodyAr: "Invalid payload" },
    };
  }

  const input = body as Record<string, unknown>;
  const partial = options.partial === true;

  const has = (key: string) => Object.prototype.hasOwnProperty.call(input, key);

  // titleAr
  if (!partial || has("titleAr")) {
    if (!isNonEmptyString(input.titleAr)) {
      errors.titleAr = "titleAr is required";
    } else if (input.titleAr.trim().length > MAX_TITLE_LENGTH) {
      errors.titleAr = `titleAr must be at most ${MAX_TITLE_LENGTH} characters`;
    }
  }

  // titleEn
  if (has("titleEn") && input.titleEn !== null && input.titleEn !== undefined) {
    if (typeof input.titleEn !== "string") {
      errors.titleEn = "titleEn must be a string";
    } else if (input.titleEn.length > MAX_TITLE_LENGTH) {
      errors.titleEn = `titleEn must be at most ${MAX_TITLE_LENGTH} characters`;
    }
  }

  // excerptAr / excerptEn
  for (const key of ["excerptAr", "excerptEn"] as const) {
    if (has(key) && input[key] !== null && input[key] !== undefined) {
      if (typeof input[key] !== "string") {
        errors[key] = `${key} must be a string`;
      } else if (input[key].length > MAX_EXCERPT_LENGTH) {
        errors[key] = `${key} must be at most ${MAX_EXCERPT_LENGTH} characters`;
      }
    }
  }

  // bodyAr
  if (!partial || has("bodyAr")) {
    if (!isNonEmptyString(input.bodyAr)) {
      errors.bodyAr = "bodyAr is required";
    }
  }

  // bodyEn
  if (has("bodyEn") && input.bodyEn !== null && input.bodyEn !== undefined) {
    if (typeof input.bodyEn !== "string") {
      errors.bodyEn = "bodyEn must be a string";
    }
  }

  // slug
  if (has("slug") && input.slug !== null && input.slug !== undefined) {
    if (typeof input.slug !== "string") {
      errors.slug = "slug must be a string";
    } else if (!SLUG_PATTERN.test(input.slug)) {
      errors.slug =
        "slug must be 3-200 characters of lowercase letters, digits and hyphens";
    }
  }

  // coverImageUrl
  if (
    has("coverImageUrl") &&
    input.coverImageUrl !== null &&
    input.coverImageUrl !== undefined
  ) {
    if (typeof input.coverImageUrl !== "string") {
      errors.coverImageUrl = "coverImageUrl must be a string";
    } else if (input.coverImageUrl.trim().length > MAX_COVER_URL_LENGTH) {
      errors.coverImageUrl = `coverImageUrl must be at most ${MAX_COVER_URL_LENGTH} characters`;
    } else if (
      input.coverImageUrl.trim() &&
      !isAllowedCoverUrl(input.coverImageUrl)
    ) {
      errors.coverImageUrl = `coverImageUrl must be an https URL on ${ALLOWED_COVER_HOST} or a root-relative path`;
    }
  }

  // isPublished
  if (has("isPublished") && typeof input.isPublished !== "boolean") {
    errors.isPublished = "isPublished must be a boolean";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const data: ArticleInput = {
    titleAr: String(input.titleAr).trim(),
    titleEn: optionalString(input.titleEn),
    excerptAr: optionalString(input.excerptAr),
    excerptEn: optionalString(input.excerptEn),
    bodyAr: String(input.bodyAr).trim(),
    bodyEn: optionalString(input.bodyEn),
    slug: optionalString(input.slug),
    coverImageUrl: optionalString(input.coverImageUrl),
    isPublished: input.isPublished === true,
  };

  return { ok: true, errors: {}, data };
}

function optionalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
