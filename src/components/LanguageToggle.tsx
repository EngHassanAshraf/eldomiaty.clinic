"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { useLocale } from "@/lib/LocaleContext";
import { UI } from "@/lib/i18n";
import { LOCALE_COOKIE_NAME, localeFromPathPrefix, stripLocalePrefix } from "@/lib/locale";

/**
 * The language switcher, shared by the desktop navbar and the mobile menu.
 *
 * Extracted so the two instances cannot drift apart: one accessible name
 * (`langSwitch`), one piece of visible state — the target language's code
 * next to the globe icon («EN» while Arabic is active).
 *
 * On locale-prefixed public pages the switcher is a real `<Link>` to the
 * same path under the other prefix: Next prefetches it, the navigation is
 * a soft router transition (no full reload, no flash), keyboard and
 * screen-reader semantics come from the anchor, and the locale provider
 * derives the new language from the prefix. The cookie is also written
 * on click so the unprefixed surfaces follow immediately.
 *
 * On unprefixed pages (auth, patient areas) there is no prefixed route to
 * navigate to, so the toggle flips the locale state + cookie in place,
 * exactly as before.
 */
interface LanguageToggleProps {
  variant?: "desktop" | "mobile";
  onToggle?: () => void;
}

export default function LanguageToggle({ variant = "desktop", onToggle }: LanguageToggleProps) {
  const { locale, setLocale } = useLocale();
  const t = UI[locale];
  const pathname = usePathname();

  const className =
    variant === "mobile"
      ? "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200"
      : "inline-flex items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-sm font-semibold transition-all duration-200 cursor-pointer hover:border-[#3A8DDE] hover:text-[#3A8DDE] hover:bg-[#FDE8EF]";
  const style =
    variant === "mobile"
      ? ({ borderColor: "rgba(58,141,222,0.35)", color: "#3A8DDE" } as const)
      : undefined;

  const target = locale === "ar" ? "en" : "ar";
  const label = locale === "ar" ? "EN" : variant === "mobile" ? "AR" : "ع ر";

  const prefix = pathname ? localeFromPathPrefix(pathname) : null;
  if (prefix && pathname) {
    const rest = stripLocalePrefix(pathname);
    const search = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : "",
    );
    search.delete("lang");
    const query = search.toString();
    const href = `/${target}${rest === "/" ? "" : rest}${query ? `?${query}` : ""}`;
    return (
      <Link
        href={href}
        className={className}
        style={style}
        aria-label={t.langSwitch}
        onClick={() => {
          document.cookie = `${LOCALE_COOKIE_NAME}=${target}; path=/; max-age=31536000; samesite=lax`;
          onToggle?.();
        }}
      >
        <Globe size={13} aria-hidden="true" />
        {label}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setLocale(target);
        onToggle?.();
      }}
      aria-label={t.langSwitch}
      className={className}
      style={style}
    >
      <Globe size={13} aria-hidden="true" />
      {label}
    </button>
  );
}
