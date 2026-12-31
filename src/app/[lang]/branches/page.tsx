import type { Metadata } from 'next';
import Link from 'next/link';
import { BRANCHES_I18N, UI, type Locale } from '@/lib/i18n';
import { localizedPublicPath } from '@/lib/locale';
import { BRANCH_SLUGS } from '@/lib/content-pages';
import { breadcrumbJsonLd, contentMetadata, jsonLdScript } from '@/lib/content-seo';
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
    title: `${t.branchesTitle} ${t.branchesHighlight} | ${locale === 'ar' ? 'عيادة د. محمد الدمياطي' : 'Dr. Mohamed Eldomiaty'}`,
    description: t.branchesDesc,
    path: '/branches',
  });
}

export default async function BranchesIndexPage({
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
      { name: t.branchesTitle, path: '/branches' },
    ]),
  ]);

  return (
    <main className="bg-section-a section-padding">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <PageBreadcrumb locale={locale} items={[]} current={t.branchesTitle} />

        <header className="mb-10">
          <span className="badge-primary">{t.branchesBadge}</span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {t.branchesTitle} <span className="text-grad-secondary">{t.branchesHighlight}</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#6b7280]">{t.branchesDesc}</p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2">
          {BRANCHES_I18N.map(branch => (
            <Link
              key={branch.id}
              href={localizedPublicPath(`/branches/${BRANCH_SLUGS[branch.id]}`, locale)}
              className="card-base p-6 block transition-shadow hover:shadow-card"
            >
              <h2 className="font-bold text-lg text-[#2d1a1a]">{branch[locale].name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#6b4c4c]">{branch[locale].address}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
