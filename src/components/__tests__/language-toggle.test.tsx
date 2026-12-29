// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { mockPathname } = vi.hoisted(() => ({
  mockPathname: { current: '/ar/articles/some-slug' },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
}));

import { LocaleProvider } from '@/lib/LocaleContext';
import LanguageToggle from '@/components/LanguageToggle';

function renderToggle(initialLocale: 'ar' | 'en' = 'ar') {
  return render(
    <LocaleProvider initialLocale={initialLocale}>
      <LanguageToggle />
    </LocaleProvider>,
  );
}

beforeEach(() => {
  mockPathname.current = '/ar/articles/some-slug';
  document.documentElement.lang = '';
  document.documentElement.dir = '';
});

describe('LanguageToggle on prefixed pages', () => {
  it('links /ar/articles/slug to /en/articles/slug (same path, other prefix)', () => {
    renderToggle('ar');
    const link = screen.getByRole('link', { name: /تغيير اللغة|Switch language/i });
    expect(link.getAttribute('href')).toBe('/en/articles/some-slug');
  });

  it('links /en/articles/slug back to /ar/articles/slug', () => {
    mockPathname.current = '/en/articles/some-slug';
    renderToggle('en');
    const link = screen.getByRole('link', { name: /تغيير اللغة|Switch language/i });
    expect(link.getAttribute('href')).toBe('/ar/articles/some-slug');
  });

  it('syncs <html lang> and dir from the URL prefix without a reload', () => {
    mockPathname.current = '/en/articles/some-slug';
    renderToggle('ar'); // stale initial locale must not win over the prefix
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
});

describe('LanguageToggle on unprefixed pages', () => {
  it('renders a button (state toggle), not a link', () => {
    mockPathname.current = '/login';
    renderToggle('ar');
    expect(screen.getByRole('button', { name: /تغيير اللغة|Switch language/i })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /تغيير اللغة|Switch language/i })).toBeNull();
  });
});
