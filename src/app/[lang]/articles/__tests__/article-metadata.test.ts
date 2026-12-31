import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindFirst } = vi.hoisted(() => ({ mockFindFirst: vi.fn() }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { article: { findFirst: mockFindFirst } },
}));

import ArticlePage, { generateMetadata } from '../[id]/page';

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

describe('article JSON-LD', () => {
  type JsonLd = Record<string, unknown>;

  async function renderJsonLd(lang: 'ar' | 'en'): Promise<{ raw: string; data: JsonLd }> {
    const el = (await ArticlePage({
      params: Promise.resolve({ lang, id: 'my-slug' }),
    })) as unknown as { props: { children: Array<Record<string, unknown>> } };
    const script = el.props.children[0] as {
      props: { dangerouslySetInnerHTML: { __html: string } };
    };
    const raw = script.props.dangerouslySetInnerHTML.__html;
    return { raw, data: JSON.parse(raw) as JsonLd };
  }

  interface GraphNode {
    '@type'?: string;
    mainEntityOfPage?: { '@id'?: string };
    inLanguage?: string;
    author?: { url?: string };
    publisher?: { url?: string };
    image?: Array<{ url?: string; caption?: string }>;
    itemListElement?: Array<{ position?: number; item?: string; name?: string }>;
  }

  function graphOf(data: JsonLd): GraphNode[] {
    return (data['@graph'] as GraphNode[]) ?? [];
  }

  function allStrings(value: unknown, acc: string[] = []): string[] {
    if (typeof value === 'string') acc.push(value);
    else if (Array.isArray(value)) value.forEach(v => allStrings(v, acc));
    else if (value && typeof value === 'object')
      Object.values(value).forEach(v => allStrings(v, acc));
    return acc;
  }

  it.each([
    ['en', 'English image alt'],
    ['ar', 'وصف عربي للصورة'],
  ] as const)('on /%s: prefixed ids, no other-locale leak, no raw storage path', async (lang, caption) => {
    mockFindFirst.mockResolvedValue(ARTICLE);
    const { raw, data } = await renderJsonLd(lang);
    const graph = graphOf(data);
    const article = graph.find(n => n['@type'] === 'Article');
    const breadcrumb = graph.find(n => n['@type'] === 'BreadcrumbList');

    expect(article).toBeTruthy();
    expect(breadcrumb).toBeTruthy();
    expect(article?.mainEntityOfPage?.['@id']).toBe(
      `https://eldomiaty.clinic/${lang}/articles/my-slug`,
    );
    expect(article?.inLanguage).toBe(lang);
    expect(article?.author?.url).toBe(`https://eldomiaty.clinic/${lang}`);
    expect(article?.publisher?.url).toBe(`https://eldomiaty.clinic/${lang}`);

    // No legacy query form, no other-locale article URL, no raw path.
    expect(raw).not.toContain('?lang=');
    const other = lang === 'en' ? 'ar' : 'en';
    expect(raw).not.toContain(`/${other}/articles/`);
    const strings = allStrings(data);
    expect(strings.some(s => s === 'covers/fixed-uuid.jpg')).toBe(false);
    expect(strings.some(s => s.startsWith('covers/'))).toBe(false);

    // The one storage reference is the resolved public URL, captioned
    // with the localized alt (authored alt wins over the title).
    expect(article?.image?.[0]?.url).toBe(
      'https://proj.supabase.co/storage/v1/object/public/article_cover_image/covers/fixed-uuid.jpg',
    );
    expect(article?.image?.[0]?.caption).toBe(caption);

    // Breadcrumb mirrors the visible trail in this page's locale.
    const items = breadcrumb?.itemListElement ?? [];
    expect(items.map(i => i.position)).toEqual([1, 2, 3]);
    expect(items.map(i => i.item)).toEqual([
      `https://eldomiaty.clinic/${lang}`,
      `https://eldomiaty.clinic/${lang}/articles`,
      `https://eldomiaty.clinic/${lang}/articles/my-slug`,
    ]);
  });
});
