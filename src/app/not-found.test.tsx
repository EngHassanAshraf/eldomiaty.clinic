// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { LocaleProvider, useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';
import NotFoundContent from './not-found-content';

function LocaleSwitcher() {
  const { locale, setLocale } = useLocale();
  return (
    <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
      toggle
    </button>
  );
}

function render404(initialLocale: 'ar' | 'en' = 'ar') {
  return render(
    <LocaleProvider initialLocale={initialLocale}>
      <LocaleSwitcher />
      <NotFoundContent />
    </LocaleProvider>,
  );
}

describe('NotFoundContent locale switching', () => {
  it('renders the Arabic copy initially and links home/articles', () => {
    render404('ar');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(UI.ar.notFoundTitle);
    expect(screen.getByRole('link', { name: new RegExp(UI.ar.notFoundHomeCta) }).getAttribute('href')).toBe('/ar');
    expect(screen.getByRole('link', { name: new RegExp(UI.ar.notFoundArticlesCta) }).getAttribute('href')).toBe('/ar/articles');
  });

  it('switches to English instantly when the locale is toggled', () => {
    render404('ar');

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(UI.en.notFoundTitle);
    expect(screen.getByRole('link', { name: new RegExp(UI.en.notFoundHomeCta) }).getAttribute('href')).toBe('/en');
    expect(screen.getByRole('link', { name: new RegExp(UI.en.notFoundArticlesCta) }).getAttribute('href')).toBe('/en/articles');
  });

  it('renders English immediately when the initial locale is English', () => {
    render404('en');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(UI.en.notFoundTitle);
  });
});
