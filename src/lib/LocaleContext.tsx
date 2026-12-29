"use client";
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "./i18n";
import { LOCALE_COOKIE_NAME, localeFromPathPrefix, parseLocale } from "./locale";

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
 * On public pages the **URL prefix** (`/ar/…`, `/en/…`) is the source of
 * truth: this provider derives the locale from the pathname first, so a
 * soft navigation between prefixes re-renders every consumer instantly.
 * On the unprefixed surfaces (auth, patient areas) the server-resolved
 * initial locale (cookie → legacy `?lang=` → `Accept-Language` → Arabic)
 * seeds the state, and `setLocale` flips it in place.
 *
 * A change is persisted to the **cookie** — the durable record the
 * server reads on the next request, so the very next page load is
 * server-rendered in the right language with no flash of the wrong one.
 * The cookie is written through `document.cookie` rather than an API
 * call, because the change must take effect on the *current* page
 * without a round-trip.
 */
export function LocaleProvider({
  children,
  initialLocale = "ar",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [stateLocale, setLocaleState] = useState<Locale>(initialLocale);
  // `usePathname` throws outside an app-router tree (isolated unit tests
  // render this provider bare); there the prefix simply does not apply.
  let pathname: string | null = null;
  try {
    pathname = usePathname();
  } catch {
    pathname = null;
  }

  // The URL prefix is the source of truth on public pages: `/en/...`
  // renders English regardless of cookie or state, and switching the
  // prefix (a soft router navigation) re-renders every consumer here
  // even though the root layout itself persists across the navigation.
  const prefixLocale = pathname ? localeFromPathPrefix(pathname) : null;
  const locale = prefixLocale ?? stateLocale;

  // Keep the (unprefixed) state in step with the server-resolved value.
  useEffect(() => {
    setLocaleState(initialLocale);
  }, [initialLocale]);

  // Keep the document element in step with the content. The server
  // renders `<html lang dir>` once per request; a client-side language
  // switch (link navigation or state toggle) must move them too, or
  // assistive tech keeps the previous language and direction.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);

    // The durable record.
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=${maxAge}; samesite=lax`;

    // Language no longer lives in the query string — on prefixed pages
    // the switcher navigates instead, and on unprefixed pages a stale
    // legacy `?lang=` is dropped so the URL stays canonical-clean.
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      window.history.replaceState({}, '', url);
    }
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
