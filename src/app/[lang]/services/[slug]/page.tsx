import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UI, type Locale } from '@/lib/i18n';
import { localizedPublicPath } from '@/lib/locale';
import { CLINIC } from '@/lib/data';
import { SERVICE_SLUG_LIST, isServiceSlug, serviceCopy } from '@/lib/content-pages';
import { absolute, breadcrumbJsonLd, contentMetadata, jsonLdScript } from '@/lib/content-seo';
import PageBreadcrumb from '@/components/PageBreadcrumb';

const BRAND = { ar: 'عيادة د. محمد الدمياطي', en: 'Dr. Mohamed Eldomiaty' } as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  const copy = serviceCopy(locale, slug);
  if (!copy) return { title: 'Service', robots: { index: false, follow: false } };
  return contentMetadata({
    locale,
    title: `${copy.title} | ${BRAND[locale]}`,
    description: copy.description,
    path: `/services/${slug}`,
  });
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  if (!isServiceSlug(slug)) notFound();
  const copy = serviceCopy(locale, slug)!;
  const t = UI[locale];
  const canonical = absolute(`/services/${slug}`, locale);

  const jsonLd = jsonLdScript([
    {
      '@type': 'Service',
      '@id': `${canonical}#service`,
      name: copy.title,
      description: copy.description,
      url: canonical,
      serviceType: copy.title,
      provider: { '@id': 'https://eldomiaty.clinic/#clinic' },
      areaServed: { '@type': 'City', name: locale === 'ar' ? 'القاهرة' : 'Cairo' },
    },
    breadcrumbJsonLd(locale, [
      { name: t.home, path: '' },
      { name: t.servicesTitle, path: '/services' },
      { name: copy.title, path: `/services/${slug}` },
    ]),
  ]);

  const others = SERVICE_SLUG_LIST.filter(s => s !== slug);

  return (
    <main className="bg-section-a section-padding">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <PageBreadcrumb
          locale={locale}
          items={[{ name: t.servicesTitle, href: localizedPublicPath('/services', locale) }]}
          current={copy.title}
        />

        <header className="mb-8">
          <span className="badge-primary">{t.servicesBadge}</span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {copy.title}
          </h1>
        </header>

        <p className="text-base leading-8 text-[#4a3232]">{copy.description}</p>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={CLINIC.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary min-h-12 inline-flex items-center"
          >
            {t.bookAppointment}
          </a>
          <a href={`tel:${CLINIC.phone}`} className="btn-outline min-h-12 inline-flex items-center">
            {CLINIC.phone}
          </a>
        </div>

        <footer className="mt-12 pt-6 border-t border-[#fad4db]/60">
          <h2 className="font-bold text-[#2d1a1a] mb-3">{t.allServices}</h2>
          <ul className="space-y-2">
            {others.map(s => {
              const other = serviceCopy(locale, s)!;
              return (
                <li key={s}>
                  <Link
                    href={localizedPublicPath(`/services/${s}`, locale)}
                    className="text-[#e8294a] font-semibold hover:underline"
                  >
                    {other.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </footer>
      </article>
    </main>
  );
}
