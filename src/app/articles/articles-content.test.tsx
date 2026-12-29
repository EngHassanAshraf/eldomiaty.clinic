// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { LocaleProvider, useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';
import {
  hasEnglishBody,
  localizedBody,
  localizedDateTag,
  localizedExcerpt,
  localizedTitle,
} from '@/lib/articles-localization';
import ArticlesListContent from '@/app/[lang]/articles/articles-list-content';
import type { ArticlesListArticle } from '@/app/[lang]/articles/articles-list-content';
import ArticleDetailContent from '@/app/[lang]/articles/[id]/article-detail-content';
import type { ArticleDetailArticle } from '@/app/[lang]/articles/[id]/article-detail-content';

function ToggleButton() {
  const { locale, setLocale } = useLocale();
  return (
    <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
      toggle
    </button>
  );
}

const LIST_ARTICLE: ArticlesListArticle = {
  id: 'a1',
  slug: 'latest-ivf-treatments',
  titleAr: 'أحدث علاجات التلقيح الصناعي',
  titleEn: 'Latest IVF Treatments',
  excerptAr: 'ملخص عربي.',
  excerptEn: 'An English summary.',
  coverImageUrl: null,
  publishedAt: '2026-01-15T00:00:00.000Z',
};

const DETAIL_ARTICLE: ArticleDetailArticle = {
  id: 'a1',
  slug: 'latest-ivf-treatments',
  titleAr: 'أحدث علاجات التلقيح الصناعي',
  titleEn: 'Latest IVF Treatments',
  excerptAr: 'ملخص عربي.',
  excerptEn: 'An English summary.',
  bodyAr: 'نص عربي للمقال.',
  bodyEn: 'English article body.',
  coverImageUrl: '/images/cover.jpg',
  coverImageAltAr: 'وصف عربي للصورة',
  coverImageAltEn: 'English image alt',
  publishedAt: '2026-01-15T00:00:00.000Z',
  updatedAt: '2026-01-15T00:00:00.000Z',
};

describe('ArticlesListContent locale switching', () => {
  it('renders Arabic first, then switches to English instantly', () => {
    render(
      <LocaleProvider initialLocale="ar">
        <ToggleButton />
        <ArticlesListContent articles={[LIST_ARTICLE]} totalPages={1} currentPage={1} />
      </LocaleProvider>,
    );

    expect(screen.getByText(LIST_ARTICLE.titleAr)).toBeTruthy();
    expect(screen.getByText(LIST_ARTICLE.excerptAr!)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));

    expect(screen.getByText(LIST_ARTICLE.titleEn!)).toBeTruthy();
    expect(screen.getByText(LIST_ARTICLE.excerptEn!)).toBeTruthy();
    expect(screen.queryByText(LIST_ARTICLE.titleAr)).toBeNull();
  });
});

describe('ArticleDetailContent locale switching', () => {
  it('switches title, excerpt and body instantly on toggle', () => {
    render(
      <LocaleProvider initialLocale="ar">
        <ToggleButton />
        <ArticleDetailContent article={DETAIL_ARTICLE} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(DETAIL_ARTICLE.titleAr);
    expect(screen.getByText(DETAIL_ARTICLE.bodyAr)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(DETAIL_ARTICLE.titleEn);
    expect(screen.getByText(DETAIL_ARTICLE.bodyEn!)).toBeTruthy();
    expect(screen.queryByText(DETAIL_ARTICLE.bodyAr)).toBeNull();
    // Breadcrumb chrome follows the locale too.
    expect(screen.getByRole('link', { name: UI.en.home }).getAttribute('href')).toBe('/en');
  });

  it('shows the authored localized cover alt per locale', () => {
    render(
      <LocaleProvider initialLocale="ar">
        <ToggleButton />
        <ArticleDetailContent article={DETAIL_ARTICLE} />
      </LocaleProvider>,
    );
    expect(screen.getByAltText('وصف عربي للصورة')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(screen.getByAltText('English image alt')).toBeTruthy();
  });

  it('falls back to the localized title as cover alt when no alt is authored', () => {
    render(
      <LocaleProvider initialLocale="en">
        <ArticleDetailContent
          article={{ ...DETAIL_ARTICLE, coverImageAltAr: null, coverImageAltEn: null }}
        />
      </LocaleProvider>,
    );
    expect(screen.getByAltText(DETAIL_ARTICLE.titleEn!)).toBeTruthy();
  });

  it('falls back to the Arabic body for an English locale when bodyEn is null', () => {
    render(
      <LocaleProvider initialLocale="en">
        <ArticleDetailContent article={{ ...DETAIL_ARTICLE, bodyEn: null, titleEn: null }} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(DETAIL_ARTICLE.titleAr);
    expect(screen.getByText(DETAIL_ARTICLE.bodyAr)).toBeTruthy();
  });
});

describe('articles-localization helpers', () => {
  const fields = {
    titleAr: 'عربي', titleEn: 'English',
    excerptAr: 'ملخص', excerptEn: null,
    bodyAr: 'جسم', bodyEn: '',
  };

  it('picks English variants only when present', () => {
    expect(localizedTitle(fields, 'en')).toBe('English');
    expect(localizedTitle(fields, 'ar')).toBe('عربي');
    expect(localizedExcerpt(fields, 'en')).toBe('ملخص'); // excerptEn null → Arabic fallback
    expect(localizedBody(fields, 'en')).toBe('جسم'); // empty bodyEn → Arabic fallback
    expect(hasEnglishBody(fields)).toBe(false);
    expect(hasEnglishBody({ bodyEn: 'x' })).toBe(true);
  });

  it('maps locales to BCP-47 date tags', () => {
    expect(localizedDateTag('ar')).toBe('ar-EG');
    expect(localizedDateTag('en')).toBe('en-GB');
  });
});
