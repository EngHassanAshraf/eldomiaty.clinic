import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindFirst } = vi.hoisted(() => ({ mockFindFirst: vi.fn() }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { article: { findFirst: mockFindFirst } },
}));

import { generateMetadata } from '../[id]/page';

const ARTICLE = {
  id: 'a1',
  slug: 'my-slug',
  titleAr: 'العنوان العربي',
  titleEn: 'English Title',
  excerptAr: null,
  excerptEn: 'English excerpt',
  bodyAr: 'نص عربي',
  bodyEn: 'English body',
  coverImageUrl: 'covers/fixed-uuid.jpg',
  coverImageAltAr: 'وصف عربي للصورة',
  coverImageAltEn: 'English image alt',
  publishedAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  viewCount: 0,
};

function languagesOf(meta: Awaited<ReturnType<typeof generateMetadata>>) {
  return meta.alternates?.languages as Record<string, string>;
}

beforeEach(() => {
  mockFindFirst.mockReset();
  process.env.SUPABASE_URL = 'https://proj.supabase.co';
  process.env.SUPABASE_ARTICLE_COVER_IMAGE_BUCKET = 'article_cover_image';
});

describe('article metadata alternates', () => {
  it('en page: canonical and languages match the current /en/ path, no duplicates', async () => {
    mockFindFirst.mockResolvedValue(ARTICLE);
    const meta = await generateMetadata({
      params: Promise.resolve({ lang: 'en', id: 'my-slug' }),
    });

    expect(meta.alternates?.canonical).toBe('https://eldomiaty.clinic/en/articles/my-slug');
    const languages = languagesOf(meta);
    expect(languages).toEqual({
      ar: 'https://eldomiaty.clinic/ar/articles/my-slug',
      en: 'https://eldomiaty.clinic/en/articles/my-slug',
      'x-default': 'https://eldomiaty.clinic/ar/articles/my-slug',
    });
    expect(new Set(Object.values(languages)).size).toBe(2);
  });

  it('ar page: canonical is the /ar/ path', async () => {
    mockFindFirst.mockResolvedValue(ARTICLE);
    const meta = await generateMetadata({
      params: Promise.resolve({ lang: 'ar', id: 'my-slug' }),
    });
    expect(meta.alternates?.canonical).toBe('https://eldomiaty.clinic/ar/articles/my-slug');
  });

  it('uses the authored cover alt in OpenGraph images', async () => {
    mockFindFirst.mockResolvedValue(ARTICLE);
    const meta = await generateMetadata({
      params: Promise.resolve({ lang: 'en', id: 'my-slug' }),
    });
    const og = meta.openGraph as { images?: Array<{ url: string; alt?: string }> };
    expect(og.images?.[0]?.alt).toBe('English image alt');
    expect(og.images?.[0]?.url).toBe(
      'https://proj.supabase.co/storage/v1/object/public/article_cover_image/covers/fixed-uuid.jpg',
    );
  });

  it('falls back to the localized title as og alt when no alt is authored', async () => {
    mockFindFirst.mockResolvedValue({ ...ARTICLE, coverImageAltAr: null, coverImageAltEn: null });
    const metaEn = await generateMetadata({
      params: Promise.resolve({ lang: 'en', id: 'my-slug' }),
    });
    const ogEn = metaEn.openGraph as { images?: Array<{ alt?: string }> };
    expect(ogEn.images?.[0]?.alt).toBe('English Title');

    const metaAr = await generateMetadata({
      params: Promise.resolve({ lang: 'ar', id: 'my-slug' }),
    });
    const ogAr = metaAr.openGraph as { images?: Array<{ alt?: string }> };
    expect(ogAr.images?.[0]?.alt).toBe('العنوان العربي');
  });
});
