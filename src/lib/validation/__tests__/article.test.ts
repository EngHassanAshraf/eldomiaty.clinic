import { describe, expect, it } from 'vitest';
import {
  ALLOWED_COVER_HOST,
  parseArticleInput,
  slugify,
  uniqueSlug,
} from '../article';

describe('parseArticleInput', () => {
  const valid = {
    titleAr: 'أحدث علاجات التلقيح الصناعي',
    titleEn: 'Latest IVF treatments',
    excerptEn: 'An English summary.',
    bodyAr: 'المحتوى الكامل للمقال.',
    bodyEn: 'The full English body.',
    isPublished: false,
  };

  it('accepts a valid payload', () => {
    const result = parseArticleInput(valid);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.data?.titleAr).toBe(valid.titleAr);
  });

  it('rejects an empty Arabic title', () => {
    const result = parseArticleInput({ ...valid, titleAr: '   ' });

    expect(result.ok).toBe(false);
    expect(result.errors.titleAr).toBeDefined();
  });

  it('rejects a missing Arabic title', () => {
    const result = parseArticleInput({ ...valid, titleAr: undefined });

    expect(result.ok).toBe(false);
    expect(result.errors.titleAr).toBeDefined();
  });

  it('rejects an over-long title', () => {
    const result = parseArticleInput({ ...valid, titleAr: 'a'.repeat(301) });

    expect(result.ok).toBe(false);
    expect(result.errors.titleAr).toBeDefined();
  });

  it('rejects an over-long English title', () => {
    const result = parseArticleInput({ ...valid, titleEn: 'a'.repeat(301) });

    expect(result.ok).toBe(false);
    expect(result.errors.titleEn).toBeDefined();
  });

  it('rejects an over-long excerpt', () => {
    const result = parseArticleInput({ ...valid, excerptAr: 'a'.repeat(601) });

    expect(result.ok).toBe(false);
    expect(result.errors.excerptAr).toBeDefined();
  });

  it('rejects missing English fields', () => {
    const result = parseArticleInput({
      titleAr: valid.titleAr,
      bodyAr: valid.bodyAr,
      isPublished: false,
    });

    expect(result.ok).toBe(false);
    expect(result.errors.titleEn).toBeDefined();
    expect(result.errors.excerptEn).toBeDefined();
    expect(result.errors.bodyEn).toBeDefined();
  });

  it('rejects a blank English excerpt', () => {
    const result = parseArticleInput({ ...valid, excerptEn: '   ' });

    expect(result.ok).toBe(false);
    expect(result.errors.excerptEn).toBeDefined();
  });

  it('rejects an empty Arabic body', () => {
    const result = parseArticleInput({ ...valid, bodyAr: '' });

    expect(result.ok).toBe(false);
    expect(result.errors.bodyAr).toBeDefined();
  });

  it('rejects a malformed slug', () => {
    const result = parseArticleInput({ ...valid, slug: 'Not A Slug!' });

    expect(result.ok).toBe(false);
    expect(result.errors.slug).toBeDefined();
  });

  it('accepts a well-formed slug', () => {
    const result = parseArticleInput({ ...valid, slug: 'ivf-treatments-2026' });

    expect(result.ok).toBe(true);
  });

  it('rejects a non-boolean isPublished', () => {
    const result = parseArticleInput({ ...valid, isPublished: 'yes' });

    expect(result.ok).toBe(false);
    expect(result.errors.isPublished).toBeDefined();
  });

  it('rejects a third-party cover URL', () => {
    const result = parseArticleInput({
      ...valid,
      coverImageUrl: 'https://evil.example.com/image.jpg',
    });

    expect(result.ok).toBe(false);
    expect(result.errors.coverImageUrl).toBeDefined();
  });

  it('rejects a non-https cover URL', () => {
    const result = parseArticleInput({
      ...valid,
      coverImageUrl: `http://${ALLOWED_COVER_HOST}/image.jpg`,
    });

    expect(result.ok).toBe(false);
    expect(result.errors.coverImageUrl).toBeDefined();
  });

  it('accepts an https cover URL on the clinic host', () => {
    const result = parseArticleInput({
      ...valid,
      coverImageUrl: `https://${ALLOWED_COVER_HOST}/images/cover.jpg`,
    });

    expect(result.ok).toBe(true);
  });

  it('accepts a root-relative cover path', () => {
    const result = parseArticleInput({ ...valid, coverImageUrl: '/images/cover.jpg' });

    expect(result.ok).toBe(true);
  });

  it('accepts an uploaded cover storage path', () => {
    const result = parseArticleInput({ ...valid, coverImageUrl: 'covers/abc-123.webp' });

    expect(result.ok).toBe(true);
  });

  it('accepts the resolved public URL of our own uploaded cover', () => {
    const base = process.env.SUPABASE_URL;
    if (!base) return;
    const url = `${base.replace(/\/$/, '')}/storage/v1/object/public/article_cover_image/covers/abc-123.webp`;
    const result = parseArticleInput({ ...valid, coverImageUrl: url });

    expect(result.ok).toBe(true);
  });

  it('accepts optional cover alt texts', () => {
    const result = parseArticleInput({
      ...valid,
      coverImageAltAr: 'وصف عربي',
      coverImageAltEn: 'English alt',
    });
    expect(result.ok).toBe(true);
    expect(result.data?.coverImageAltEn).toBe('English alt');
  });

  it('rejects an over-long cover alt', () => {
    const result = parseArticleInput({ ...valid, coverImageAltEn: 'a'.repeat(301) });
    expect(result.ok).toBe(false);
    expect(result.errors.coverImageAltEn).toBeDefined();
  });

  it('rejects a protocol-relative cover path', () => {
    const result = parseArticleInput({ ...valid, coverImageUrl: '//evil.example.com/x.jpg' });

    expect(result.ok).toBe(false);
    expect(result.errors.coverImageUrl).toBeDefined();
  });

  it('rejects a non-object payload without throwing', () => {
    for (const payload of [null, undefined, 'a string', 42]) {
      const result = parseArticleInput(payload);
      expect(result.ok).toBe(false);
    }
  });

  it('in partial mode, an absent required field is not an error', () => {
    const result = parseArticleInput({ titleEn: 'Only the title' }, { partial: true });

    expect(result.ok).toBe(true);
  });

  it('in partial mode, a present but empty required field is still an error', () => {
    const result = parseArticleInput({ titleAr: '' }, { partial: true });

    expect(result.ok).toBe(false);
    expect(result.errors.titleAr).toBeDefined();
  });
});

describe('slugify', () => {
  it('lowercases and hyphenates a Latin title', () => {
    expect(slugify('Latest IVF Treatments')).toBe('latest-ivf-treatments');
  });

  it('strips accents', () => {
    expect(slugify('Café Médical')).toBe('cafe-medical');
  });

  it('collapses a run of separators into one hyphen', () => {
    expect(slugify('Hello --- World')).toBe('hello-world');
  });

  it('handles Arabic input without throwing', () => {
    const slug = slugify('أحدث علاجات التلقيح الصناعي');

    expect(typeof slug).toBe('string');
    expect(slug.length).toBeGreaterThan(0);
  });

  it('falls back to a token for an entirely non-Latin title', () => {
    const slug = slugify('أحدث علاجات');

    expect(slug).toMatch(/^article-[a-z0-9]+$/);
  });

  it('produces a slug the slug pattern accepts', () => {
    const slug = slugify('Some Title');

    expect(slug).toMatch(/^[a-z0-9-]{3,200}$/);
  });
});

describe('uniqueSlug', () => {
  it('returns the base slug when it is free', async () => {
    const slug = await uniqueSlug('free-slug', async () => false);

    expect(slug).toBe('free-slug');
  });

  it('appends a numeric suffix when the base is taken', async () => {
    const taken = new Set(['taken-slug', 'taken-slug-2']);
    const slug = await uniqueSlug('taken-slug', async (candidate) => taken.has(candidate));

    expect(slug).toBe('taken-slug-3');
  });

  it('keeps the result within the column width', async () => {
    const longBase = 'a'.repeat(200);
    // Only the base and the first numeric suffix are taken, so the second
    // candidate is free.
    const taken = new Set([longBase, `${longBase.slice(0, 193)}-2`]);
    const slug = await uniqueSlug(longBase, async (candidate) => taken.has(candidate));

    expect(slug.length).toBeLessThanOrEqual(200);
  });

  it('throws when every candidate is taken', async () => {
    await expect(uniqueSlug('a'.repeat(200), async () => true)).rejects.toThrow(
      /Could not find a free slug/
    );
  });
});
