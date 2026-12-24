"use client";
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import type { Locale } from "./i18n";
import { LOCALE_COOKIE_NAME, parseLocale } from "./locale";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "ar",
  setLocale: () => {},
});

/**
 * The locale context.
 *
 * The **server** resolves the initial locale (cookie → `?lang=` →
 * `Accept-Language` → Arabic) and passes it in. This component keeps it in
 * sync and persists a change.
 *
 * A change is persisted two ways, deliberately:
 *
 * - The **cookie** is the durable record. The server reads it on the next
 *   request, so the very next page load is server-rendered in the right
 *   language — no flash of the wrong one.
 * - The **`?lang=` query parameter** is updated in the address bar, so the
 *   URL is shareable and a link carries the language.
 *
 * The cookie is written through `document.cookie` rather than an API call,
 * because the change must take effect on the *current* page without a
 * round-trip. The `/api/locale` endpoint exists for the server-rendered
 * case, where there is no client yet.
 */
export function LocaleProvider({
  children,
  initialLocale = "ar",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Keep the context in step with the server-resolved value.
  useEffect(() => {
    setLocaleState(initialLocale);
  }, [initialLocale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);

    // The durable record.
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=${maxAge}; samesite=lax`;

    // The shareable URL.
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState({}, '', url);

    // Keep the document element in step with the content. The server
    // renders `<html lang dir>` once per request; without this the
    // attribute keeps the previous language (and reading direction for
    // assistive tech) until the next navigation, even though every
    // client component already re-rendered in the new language.
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }, []);

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}

/**
 * Reads the locale cookie on the client.
 *
 * Used by the client-side language switcher so it can show the current
 * language before the server has rendered anything.
 */
export function readLocaleCookie(): Locale | null {
  if (typeof document === 'undefined') return null;

  for (const part of document.cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === LOCALE_COOKIE_NAME) {
      return parseLocale(rest.join('='));
    }
  }

  return null;
}
