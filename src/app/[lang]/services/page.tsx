import type { Metadata } from 'next';
import Link from 'next/link';
import { UI, type Locale } from '@/lib/i18n';
import { localizedPublicPath } from '@/lib/locale';
import { SERVICE_SLUG_LIST, serviceCopy } from '@/lib/content-pages';
import { absolute, breadcrumbJsonLd, contentMetadata, jsonLdScript } from '@/lib/content-seo';
import PageBreadcrumb from '@/components/PageBreadcrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  const t = UI[locale];
  return contentMetadata({
    locale,
    title: `${t.servicesTitle} ${t.servicesHighlight} | ${locale === 'ar' ? 'عيادة د. محمد الدمياطي' : 'Dr. Mohamed Eldomiaty'}`,
    description:
      locale === 'ar'
        ? 'خدمات عيادة د. محمد الدمياطي: الحقن المجهري، المناظير النسائية، أورام النساء، ورعاية الحمل الحرج والولادة بدون ألم في القاهرة.'
        : "At Dr. Mohamed Eldomiaty's Cairo clinics: IVF/ICSI, gynecological endoscopy, oncology surgery and high-risk pregnancy care.",
    path: '/services',
  });
}

export default async function ServicesIndexPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  const t = UI[locale];

  const jsonLd = jsonLdScript([
    breadcrumbJsonLd(locale, [
      { name: t.home, path: '' },
      { name: t.servicesTitle, path: '/services' },
    ]),
  ]);

  return (
    <main className="bg-section-a section-padding">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <PageBreadcrumb
          locale={locale}
          items={[]}
          current={t.servicesTitle}
        />

        <header className="mb-10">
          <span className="badge-primary">{t.servicesBadge}</span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {t.servicesTitle} <span className="text-grad-secondary">{t.servicesHighlight}</span>
          </h1>
        </header>

        <div className="grid gap-5 sm:grid-cols-2">
          {SERVICE_SLUG_LIST.map(slug => {
            const copy = serviceCopy(locale, slug)!;
            return (
              <Link
                key={slug}
                href={localizedPublicPath(`/services/${slug}`, locale)}
                className="card-base p-6 block transition-shadow hover:shadow-card"
              >
                <h2 className="font-bold text-lg text-[#2d1a1a]">{copy.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#6b4c4c]">{copy.description}</p>
              </Link>
            );
          })}
        </div>

        <p className="mt-10 text-sm text-[#8a6a6a]">
          <a href={absolute('', locale)} className="hover:text-[#C2185B]">
            {t.home}
          </a>
        </p>
      </div>
    </main>
  );
}
