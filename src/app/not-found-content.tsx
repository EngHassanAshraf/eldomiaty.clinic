'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, MapPin, MessageCircle } from 'lucide-react';

import { UI } from '@/lib/i18n';
import { useLocale } from '@/lib/LocaleContext';
import { CLINIC } from '@/lib/data';
import { localizedPublicPath } from '@/lib/locale';

/**
 * The body of the custom 404 page (`src/app/not-found-content.tsx`).
 *
 * Deliberately a **client** component reading `useLocale()`, unlike the
 * server-rendered article pages: the navbar language switcher only flips
 * React state + cookie + `?lang=` (no server round-trip), so a server
 * component's text would stay frozen in the language the server rendered
 * until the next navigation. A client component re-renders instantly when
 * the switcher is toggled — the same pattern as every other client page
 * (e.g. `src/app/maintenance/page.tsx`).
 *
 * No hydration flash in practice: the root layout resolves the initial
 * locale on the server and passes it to `LocaleProvider` as
 * `initialLocale`, which is also this component's first client value, so
 * SSR output and first client render already agree.
 *
 * Metadata (title/description) stays server-side in the wrapper
 * `src/app/not-found.tsx`, because `metadata` exports are server-only.
 *
 * The requested URL is never echoed into the page.
 */
export default function NotFoundContent() {
  const { locale } = useLocale();
  const t = UI[locale];
  const isRTL = locale === 'ar';
  const HomeArrow = isRTL ? ArrowLeft : ArrowRight;

  const helpfulLinks = [
    {
      href: localizedPublicPath('/articles', locale),
      icon: BookOpen,
      title: t.notFoundArticlesTitle,
      desc: t.notFoundArticlesDesc,
      external: false,
    },
    {
      href: localizedPublicPath('/#branches', locale),
      icon: MapPin,
      title: t.notFoundBranchesTitle,
      desc: t.notFoundBranchesDesc,
      external: false,
    },
    {
      href: CLINIC.whatsappLink,
      icon: MessageCircle,
      title: t.notFoundWhatsAppTitle,
      desc: t.notFoundWhatsAppDesc,
      external: true,
    },
  ];

  return (
    <section className="bg-hero section-padding flex min-h-[70vh] items-center justify-center px-4 overflow-hidden">
      <div className="mt-28 w-full max-w-3xl text-center">
        <div className="animate-fade-up space-y-6">
          <span className="badge-primary mx-auto w-fit">{t.notFoundBadge}</span>

          <div
            aria-hidden="true"
            className="text-grad-primary font-black leading-none tracking-tight text-[clamp(5rem,22vw,9.5rem)]"
          >
            404
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#2d1a1a]">
            {t.notFoundTitle}
          </h1>

          <div className="divider-primary" />

          <p className="mx-auto max-w-xl text-base leading-relaxed text-[#8a6a6a]">
            {t.notFoundMessage}
          </p>

          <div className="flex flex-col items-stretch justify-center gap-3 pt-2 sm:flex-row sm:items-center">
            <Link href={localizedPublicPath('/', locale)} className="btn-primary min-h-12 w-full sm:w-auto">
              <HomeArrow className="h-5 w-5 shrink-0" aria-hidden="true" />
              {t.notFoundHomeCta}
            </Link>
            <Link href={localizedPublicPath('/articles', locale)} className="btn-outline min-h-12 w-full sm:w-auto">
              {t.notFoundArticlesCta}
            </Link>
          </div>
        </div>

        <div className="animate-fade-up mt-12 grid gap-4 text-start sm:grid-cols-3" style={{ animationDelay: '0.15s' }}>
          {helpfulLinks.map((link) => {
            const Icon = link.icon;
            const cardClassName =
              'card-base glass block min-w-0 p-5 transition-transform duration-200 hover:-translate-y-1';
            const content = (
              <>
                <span className="grad-primary mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="block text-base font-bold text-[#2d1a1a]">{link.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-[#8a6a6a]">{link.desc}</span>
              </>
            );
            return link.external ? (
              <a
                key={link.title}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cardClassName}
              >
                {content}
              </a>
            ) : (
              <Link key={link.title} href={link.href} className={cardClassName}>
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
