import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UI, type Locale } from '@/lib/i18n';
import { localizedPublicPath } from '@/lib/locale';
import { CLINIC } from '@/lib/data';
import { BRANCH_SLUG_LIST, branchBySlug } from '@/lib/content-pages';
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
  const data = branchBySlug(slug);
  if (!data) return { title: 'Branch', robots: { index: false, follow: false } };
  const b = data.branch[locale];
  return contentMetadata({
    locale,
    title: `${BRAND[locale]} — ${b.name}`,
    description: `${b.name}: ${b.address}. ${
      locale === 'ar'
        ? `للحجز والاستفسار اتصل بنا على ${CLINIC.phone}`
        : `Book or enquire on ${CLINIC.phone}`
    }`,
    path: `/branches/${slug}`,
  });
}

export default async function BranchPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  const data = branchBySlug(slug);
  if (!data) notFound();
  const b = data.branch[locale];
  const t = UI[locale];
  const canonical = absolute(`/branches/${slug}`, locale);
  const mapsUrl = `https://www.google.com/maps?q=${data.coords.lat},${data.coords.lng}`;

  const jsonLd = jsonLdScript([
    {
      '@type': 'MedicalClinic',
      '@id': `${canonical}#clinic`,
      name: `${BRAND[locale]} — ${b.name}`,
      url: canonical,
      telephone: CLINIC.whatsapp,
      email: CLINIC.email,
      address: {
        '@type': 'PostalAddress',
        addressLocality: b.name,
        addressRegion: locale === 'ar' ? 'القاهرة' : 'Cairo',
        addressCountry: 'EG',
        streetAddress: b.address,
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: data.coords.lat,
        longitude: data.coords.lng,
      },
      parentOrganization: { '@id': 'https://eldomiaty.clinic/#clinic' },
    },
    breadcrumbJsonLd(locale, [
      { name: t.home, path: '' },
      { name: t.branchesTitle, path: '/branches' },
      { name: b.name, path: `/branches/${slug}` },
    ]),
  ]);

  const others = BRANCH_SLUG_LIST.filter(s => s !== slug)
    .map(s => branchBySlug(s)!)
    .filter(Boolean);

  return (
    <main className="bg-section-a section-padding">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <PageBreadcrumb
          locale={locale}
          items={[{ name: t.branchesTitle, href: localizedPublicPath('/branches', locale) }]}
          current={b.name}
        />

        <header className="mb-8">
          <span className="badge-primary">{t.branchesBadge}</span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {b.name}
          </h1>
          <p className="mt-3 text-base leading-8 text-[#4a3232]">{b.address}</p>
        </header>

        <dl className="space-y-3 text-sm text-[#4a3232]">
          <div>
            <dt className="font-bold">{t.whatsapp}</dt>
            <dd>
              <a href={`tel:${CLINIC.phone}`} className="hover:text-[#C2185B]">
                {CLINIC.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-bold">{t.footerSub}</dt>
            <dd>
              <a href={`mailto:${CLINIC.email}`} className="hover:text-[#C2185B]" dir="ltr">
                {CLINIC.email}
              </a>
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={CLINIC.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary min-h-12 inline-flex items-center"
          >
            {t.bookAppointment}
          </a>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline min-h-12 inline-flex items-center"
          >
            {b.name}
          </a>
        </div>

        <footer className="mt-12 pt-6 border-t border-[#fad4db]/60">
          <h2 className="font-bold text-[#2d1a1a] mb-3">{t.branchesTitle}</h2>
          <ul className="space-y-2">
            {others.map(o => (
              <li key={o.slug}>
                <Link
                  href={localizedPublicPath(`/branches/${o.slug}`, locale)}
                  className="text-[#C2185B] font-semibold hover:underline"
                >
                  {o.branch[locale].name}
                </Link>
              </li>
            ))}
          </ul>
        </footer>
      </article>
    </main>
  );
}
