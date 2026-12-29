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
  coverImageAltAr?: string;
  coverImageAltEn?: string;
  isPublished?: string;
}

export interface ArticleInput {
  titleAr: string;
  titleEn: string;
  excerptAr?: string | null;
  excerptEn: string;
  bodyAr: string;
  bodyEn: string;
  slug?: string | null;
  coverImageUrl?: string | null;
  coverImageAltAr?: string | null;
  coverImageAltEn?: string | null;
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
const MAX_COVER_ALT_LENGTH = 300;

/** The clinic's own host. A cover image from anywhere else is rejected. */
export const ALLOWED_COVER_HOST = SITE_HOST;

const SLUG_PATTERN = /^[a-z0-9-]{3,200}$/;

/** A cover object path issued by the upload route (`covers/<uuid>.<ext>`). */
const COVER_STORAGE_PATH_PATTERN = /^covers\/[A-Za-z0-9._-]+$/;

/**
 * Whether a cover image URL is allowed.
 *
 * Only the clinic's own host, a root-relative path, or a storage path
 * issued by the cover upload route. Anything else is rejected because
 * `next/image` would fail at render time, and because an admin should
 * not be able to point the site's content at a third-party image host.
 */
export function isAllowedCoverUrl(value: string): boolean {
  const trimmed = value.trim();

  // A storage path from the upload route (`covers/<uuid>.webp`).
  if (COVER_STORAGE_PATH_PATTERN.test(trimmed) && !trimmed.includes("..")) {
    return true;
  }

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
  if (url.hostname === ALLOWED_COVER_HOST) return true;

  // The resolved public URL of one of our own uploaded covers. The API
  // returns covers as URLs, so an unchanged cover round-trips back on
  // save — it must be accepted here, restricted to our bucket's covers
  // prefix on our own Supabase host.
  const supabaseUrl = process.env.SUPABASE_URL;
  if (supabaseUrl) {
    try {
      const supabaseHost = new URL(supabaseUrl).hostname;
      const bucket =
        process.env.SUPABASE_ARTICLE_COVER_IMAGE_BUCKET ||
        "article_cover_image";
      if (
        url.hostname === supabaseHost &&
        url.pathname.startsWith(
          `/storage/v1/object/public/${bucket}/covers/`,
        )
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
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

  // titleEn — required, mirroring titleAr. Every article carries a full
  // English variant (stored NOT NULL), so an absent/blank English title
  // is a field error, not a silent null.
  if (!partial || has("titleEn")) {
    if (!isNonEmptyString(input.titleEn)) {
      errors.titleEn = "titleEn is required";
    } else if (input.titleEn.trim().length > MAX_TITLE_LENGTH) {
      errors.titleEn = `titleEn must be at most ${MAX_TITLE_LENGTH} characters`;
    }
  }

  // excerptAr — optional (the description fallback derives one from the
  // body when absent).
  if (has("excerptAr") && input.excerptAr !== null && input.excerptAr !== undefined) {
    if (typeof input.excerptAr !== "string") {
      errors.excerptAr = "excerptAr must be a string";
    } else if (input.excerptAr.length > MAX_EXCERPT_LENGTH) {
      errors.excerptAr = `excerptAr must be at most ${MAX_EXCERPT_LENGTH} characters`;
    }
  }

  // excerptEn — required and non-empty, mirroring the full-variant rule.
  if (!partial || has("excerptEn")) {
    if (!isNonEmptyString(input.excerptEn)) {
      errors.excerptEn = "excerptEn is required";
    } else if (input.excerptEn.trim().length > MAX_EXCERPT_LENGTH) {
      errors.excerptEn = `excerptEn must be at most ${MAX_EXCERPT_LENGTH} characters`;
    }
  }

  // bodyAr
  if (!partial || has("bodyAr")) {
    if (!isNonEmptyString(input.bodyAr)) {
      errors.bodyAr = "bodyAr is required";
    }
  }

  // bodyEn — required, mirroring bodyAr.
  if (!partial || has("bodyEn")) {
    if (!isNonEmptyString(input.bodyEn)) {
      errors.bodyEn = "bodyEn is required";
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
      errors.coverImageUrl = `coverImageUrl must be an https URL on ${ALLOWED_COVER_HOST}, a root-relative path, or an uploaded cover storage path`;
    }
  }

  // coverImageAltAr / coverImageAltEn — optional localized alt text.
  for (const key of ["coverImageAltAr", "coverImageAltEn"] as const) {
    if (has(key) && input[key] !== null && input[key] !== undefined) {
      if (typeof input[key] !== "string") {
        errors[key] = `${key} must be a string`;
      } else if (input[key].trim().length > MAX_COVER_ALT_LENGTH) {
        errors[key] = `${key} must be at most ${MAX_COVER_ALT_LENGTH} characters`;
      }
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
    // In partial mode an absent field reads as "undefined" here, exactly
    // like titleAr above; PATCH copies only keys the client sent, so the
    // placeholder never reaches the database.
    titleEn: String(input.titleEn).trim(),
    excerptAr: optionalString(input.excerptAr),
    excerptEn: String(input.excerptEn).trim(),
    bodyAr: String(input.bodyAr).trim(),
    bodyEn: String(input.bodyEn).trim(),
    slug: optionalString(input.slug),
    coverImageUrl: optionalString(input.coverImageUrl),
    coverImageAltAr: optionalString(input.coverImageAltAr),
    coverImageAltEn: optionalString(input.coverImageAltEn),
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
