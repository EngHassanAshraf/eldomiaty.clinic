import { UI, type LegalPage, type Locale } from '@/lib/i18n';
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/content-seo';
import PageBreadcrumb from './PageBreadcrumb';

/**
 * Shared renderer for the privacy/terms pages: visible breadcrumb,
 * intro, section-by-section body, and matching WebPage +
 * BreadcrumbList JSON-LD in the page locale.
 */
export default function LegalDocument({
  locale,
  page,
  path,
}: {
  locale: Locale;
  page: LegalPage;
  path: string;
}) {
  const t = UI[locale];
  const jsonLd = jsonLdScript([
    {
      '@type': 'WebPage',
      '@id': `https://eldomiaty.clinic/${locale}${path}`,
      name: page.title,
      description: page.description,
      inLanguage: locale,
      isPartOf: { '@id': 'https://eldomiaty.clinic/#clinic' },
    },
    breadcrumbJsonLd(locale, [
      { name: t.home, path: '' },
      { name: page.title, path },
    ]),
  ]);

  return (
    <main className="bg-section-a section-padding">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <PageBreadcrumb locale={locale} items={[]} current={page.title} />

        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-black text-[#2d1a1a] tracking-tight">
            {page.title}
          </h1>
          <p className="mt-3 text-base leading-8 text-[#6b4c4c]">{page.intro}</p>
        </header>

        {page.sections.map(section => (
          <section key={section.heading} className="mb-8">
            <h2 className="text-xl font-bold text-[#2d1a1a] mb-2">{section.heading}</h2>
            <p className="text-base leading-8 text-[#4a3232]">{section.body}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
