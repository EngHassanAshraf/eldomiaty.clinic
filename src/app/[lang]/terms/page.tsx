import type { Metadata } from 'next';
import { TERMS_I18N, type Locale } from '@/lib/i18n';
import { contentMetadata } from '@/lib/content-seo';
import LegalDocument from '@/components/LegalDocument';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  const page = TERMS_I18N[locale];
  return contentMetadata({
    locale,
    title: page.title,
    description: page.description,
    path: '/terms',
  });
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
  return <LegalDocument locale={locale} page={TERMS_I18N[locale]} path="/terms" />;
}
