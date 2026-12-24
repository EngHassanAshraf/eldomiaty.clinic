"use client";

import { Globe } from "lucide-react";
import { useLocale } from "@/lib/LocaleContext";
import { UI } from "@/lib/i18n";

/**
 * The language switcher, shared by the desktop navbar and the mobile menu.
 *
 * Extracted so the two instances cannot drift apart: one toggle handler,
 * one accessible name (`langSwitch`), one piece of visible state — the
 * target language's code next to the globe icon («EN» while Arabic is
 * active, «ع ر» while English is).
 *
 * `variant` carries only the layout differences that already existed
 * between the two placements (desktop pill row vs full-width mobile row);
 * the toggle behavior is identical.
 *
 * Clicking toggles instantly: `setLocale` flips React state (every client
 * component re-renders in the new language), persists the cookie, updates
 * `?lang=` in the address bar, and syncs `<html lang dir>` — no reload
 * and no server round-trip anywhere on the site.
 */
interface LanguageToggleProps {
  variant?: "desktop" | "mobile";
  onToggle?: () => void;
}

export default function LanguageToggle({ variant = "desktop", onToggle }: LanguageToggleProps) {
  const { locale, setLocale } = useLocale();
  const t = UI[locale];

  const handleClick = () => {
    setLocale(locale === "ar" ? "en" : "ar");
    onToggle?.();
  };

  if (variant === "mobile") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={t.langSwitch}
        className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200"
        style={{ borderColor: "rgba(58,141,222,0.35)", color: "#3A8DDE" }}
      >
        <Globe size={13} />
        {locale === "ar" ? "EN" : "AR"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={t.langSwitch}
      className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-sm font-semibold transition-all duration-200 cursor-pointer hover:border-[#3A8DDE] hover:text-[#3A8DDE] hover:bg-[#FDE8EF]"
      style={{ borderColor: "rgba(58,141,222,0.35)", color: "#3A8DDE" }}
    >
      <Globe size={13} />
      {locale === "ar" ? "EN" : "ع ر"}
    </button>
  );
}
