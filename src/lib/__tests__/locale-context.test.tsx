// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const headerBag = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      for (const part of document.cookie.split(';')) {
        const [n, ...rest] = part.trim().split('=');
        if (n === name) return { name, value: rest.join('=') };
      }
      return undefined;
    },
  }),
  headers: async () => ({
    get: (name: string) => headerBag.get(name.toLowerCase()) ?? null,
  }),
}));

import { LocaleProvider, useLocale } from '../LocaleContext';
import { LOCALE_COOKIE_NAME } from '../locale';
import { UI } from '../i18n';
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '../locale-server';

function ToggleButton() {
  const { locale, setLocale } = useLocale();
  return (
    <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
      toggle-to-{locale === 'ar' ? 'en' : 'ar'}
    </button>
  );
}

function renderWithToggle(initialLocale: 'ar' | 'en') {
  return render(
    <LocaleProvider initialLocale={initialLocale}>
      <ToggleButton />
    </LocaleProvider>,
  );
}

beforeEach(() => {
  headerBag.clear();
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
  document.cookie = `${LOCALE_COOKIE_NAME}=; Max-Age=0; path=/`;
});

describe('LocaleProvider <html> sync', () => {
  it('updates <html lang dir> and the cookie when switching to English', () => {
    renderWithToggle('ar');

    fireEvent.click(screen.getByRole('button', { name: 'toggle-to-en' }));

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=en`);
  });

  it('switches back to Arabic (rtl) on the next toggle', () => {
    renderWithToggle('en');
    // Server-rendered attributes for the initial English page.
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';

    fireEvent.click(screen.getByRole('button', { name: 'toggle-to-ar' }));

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=ar`);
  });
});

describe('resolveRequestLocale stamped header', () => {
  it('prefers the middleware-stamped header over query, cookie and Accept-Language', async () => {
    headerBag.set(LOCALE_REQUEST_HEADER, 'en');
    document.cookie = `${LOCALE_COOKIE_NAME}=ar; path=/`;
    const params = new URLSearchParams('lang=ar');
    await expect(resolveRequestLocale(params, 'ar-EG')).resolves.toBe('en');
  });

  it('ignores an invalid stamped header and falls through to the chain', async () => {
    headerBag.set(LOCALE_REQUEST_HEADER, 'fr');
    document.cookie = `${LOCALE_COOKIE_NAME}=en; path=/`;
    await expect(resolveRequestLocale(null, null)).resolves.toBe('en');
  });
});

describe('resolveRequestLocale precedence', () => {
  it('prefers an explicit ?lang= over a stale cookie', async () => {
    document.cookie = `${LOCALE_COOKIE_NAME}=ar; path=/`;
    const params = new URLSearchParams('lang=en');
    await expect(resolveRequestLocale(params, null)).resolves.toBe('en');
  });

  it('falls back to the cookie when ?lang= is absent or invalid', async () => {
    document.cookie = `${LOCALE_COOKIE_NAME}=en; path=/`;
    await expect(resolveRequestLocale(new URLSearchParams('lang=fr'), null)).resolves.toBe('en');
    await expect(resolveRequestLocale(null, null)).resolves.toBe('en');
  });

  it('still resolves the i18n strings for the winning locale', async () => {
    document.cookie = `${LOCALE_COOKIE_NAME}=ar; path=/`;
    const locale = await resolveRequestLocale(new URLSearchParams('lang=en'), null);
    expect(UI[locale].langSwitch).toBe(UI.en.langSwitch);
  });
});
