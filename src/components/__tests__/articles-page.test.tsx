/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

/**
 * The public article list.
 *
 * The previous version of this test asserted the **removed** stub behaviour:
 * `'Coming Soon'` for a regular user and `'New Article'`/`'Total Views'` for
 * an admin. After F4 the public page has no role branch at all — an
 * anonymous visitor and an admin see the same list — and the admin controls
 * live in a dashboard tab.
 *
 * The page is an async **server component** now, so it is rendered by
 * awaiting it and the data source is mocked.
 */

const { mockFindMany, mockCount } = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
  mockCount: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { article: { findMany: mockFindMany, count: mockCount } },
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'accept-language': 'en' }),
  cookies: async () => new Map(),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import ArticlesPage from '../../app/articles/page';
import { LocaleProvider } from '@/lib/LocaleContext';

/** The list body is a client component reading `useLocale()`; wrap the
 *  server-rendered element in the same provider the root layout uses,
 *  with the same initial locale the mocked headers resolve to. */
function renderList(page: Awaited<ReturnType<typeof ArticlesPage>>, initialLocale: 'ar' | 'en' = 'en') {
  return render(<LocaleProvider initialLocale={initialLocale}>{page}</LocaleProvider>);
}

const ARTICLES = [
  {
    id: 'a1',
    slug: 'latest-ivf-treatments',
    titleAr: 'أحدث علاجات التلقيح الصناعي',
    titleEn: 'Latest IVF Treatments',
    excerptAr: 'ملخص عربي.',
    excerptEn: 'An English summary.',
    coverImageUrl: null,
    publishedAt: new Date('2026-01-15'),
  },
  {
    id: 'a2',
    slug: 'when-to-see-a-gynecologist',
    titleAr: 'متى تحتاجين زيارة أخصائي',
    titleEn: 'When to See a Gynecologist',
    excerptAr: null,
    excerptEn: null,
    coverImageUrl: null,
    publishedAt: new Date('2026-02-01'),
  },
];

beforeEach(() => {
  mockFindMany.mockReset();
  mockCount.mockReset();
  mockFindMany.mockResolvedValue(ARTICLES);
  mockCount.mockResolvedValue(ARTICLES.length);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('the public article list', () => {
  it('queries only published articles', async () => {
    await ArticlesPage({ searchParams: Promise.resolve({}) });

    expect(mockFindMany).toHaveBeenCalledTimes(1);
    const args = mockFindMany.mock.calls[0][0];
    expect(args.where).toEqual({ isPublished: true });
  });

  it('renders the article titles in the resolved locale', async () => {
    const page = await ArticlesPage({ searchParams: Promise.resolve({}) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByText('Latest IVF Treatments')).toBeTruthy();
      expect(screen.getByText('When to See a Gynecologist')).toBeTruthy();
    });
  });

  it('renders the excerpt', async () => {
    const page = await ArticlesPage({ searchParams: Promise.resolve({}) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByText('An English summary.')).toBeTruthy();
    });
  });

  it('renders the empty state when there are no published articles', async () => {
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);

    const page = await ArticlesPage({ searchParams: Promise.resolve({}) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByText(/No published articles yet/)).toBeTruthy();
    });
  });

  it('renders nothing from the removed stub behaviour', async () => {
    const page = await ArticlesPage({ searchParams: Promise.resolve({}) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByText('Latest IVF Treatments')).toBeTruthy();
    });

    // The old stub's markers must not reappear.
    expect(screen.queryByText('Coming Soon')).toBeNull();
    expect(screen.queryByText('New Article')).toBeNull();
    expect(screen.queryByText('Total Views')).toBeNull();
  });

  it('has no role branch — the list is the same for everyone', async () => {
    const page = await ArticlesPage({ searchParams: Promise.resolve({}) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByText('Latest IVF Treatments')).toBeTruthy();
    });

    // There is no admin-only control on the public page.
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the pagination when there is more than one page', async () => {
    mockCount.mockResolvedValue(30);

    const page = await ArticlesPage({ searchParams: Promise.resolve({ page: '2' }) });
    renderList(page);

    await waitFor(() => {
      expect(screen.getByLabelText('Pagination')).toBeTruthy();
    });

    // Page 2 is the current page.
    const current = screen.getByLabelText('Pagination').querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe('2');
  });

  it('renders the Arabic title when the locale is Arabic', async () => {
    const page = await ArticlesPage({ searchParams: Promise.resolve({ lang: 'ar' }) });
    renderList(page, 'ar');

    await waitFor(() => {
      expect(screen.getByText('أحدث علاجات التلقيح الصناعي')).toBeTruthy();
    });
  });
});
