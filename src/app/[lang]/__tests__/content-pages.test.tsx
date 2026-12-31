// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateMetadata as serviceMeta } from '../services/[slug]/page';
import ServicePage from '../services/[slug]/page';
import { generateMetadata as branchMeta } from '../branches/[slug]/page';
import BranchPage from '../branches/[slug]/page';
import { generateMetadata as privacyMeta } from '../privacy/page';

describe('content page metadata', () => {
  it('service page (en): canonical + alternates carry the /en/ prefix', async () => {
    const meta = await serviceMeta({
      params: Promise.resolve({ lang: 'en', slug: 'icsi' }),
    });
    expect(meta.alternates?.canonical).toBe('https://eldomiaty.clinic/en/services/icsi');
    const languages = meta.alternates?.languages as Record<string, string>;
    expect(languages.ar).toBe('https://eldomiaty.clinic/ar/services/icsi');
    expect(languages['x-default']).toBe('https://eldomiaty.clinic/ar/services/icsi');
  });

  it('branch page (ar): canonical carries the /ar/ prefix', async () => {
    const meta = await branchMeta({
      params: Promise.resolve({ lang: 'ar', slug: 'mohandessin' }),
    });
    expect(meta.alternates?.canonical).toBe(
      'https://eldomiaty.clinic/ar/branches/mohandessin',
    );
  });

  it('privacy page (en): canonical is /en/privacy', async () => {
    const meta = await privacyMeta({ params: Promise.resolve({ lang: 'en' }) });
    expect(meta.alternates?.canonical).toBe('https://eldomiaty.clinic/en/privacy');
  });

  it('unknown service slug renders the 404 gate', async () => {
    let digest = '';
    try {
      await ServicePage({ params: Promise.resolve({ lang: 'en', slug: 'nope' }) });
    } catch (e) {
      digest = String((e as { digest?: unknown })?.digest ?? e);
    }
    expect(digest).toContain('404');
  });
});

describe('content page rendering', () => {
  it('service page renders localized title, prefixed breadcrumb and Service JSON-LD', async () => {
    const el = await ServicePage({
      params: Promise.resolve({ lang: 'en', slug: 'icsi' }),
    });
    const html = renderToStaticMarkup(el);
    expect(html).toContain('ICSI');
    expect(html).toContain('href="/en/services"');
    expect(html).toContain('"@type":"Service"');
    expect(html).toContain('https://eldomiaty.clinic/en/services/icsi');
    expect(html).not.toContain('?lang=');
  });

  it('branch page renders the localized address and geo JSON-LD', async () => {
    const el = await BranchPage({
      params: Promise.resolve({ lang: 'ar', slug: 'new-cairo' }),
    });
    const html = renderToStaticMarkup(el);
    expect(html).toContain('التجمع الخامس');
    expect(html).toContain('كايرو ميديكال سنتر');
    expect(html).toContain('"@type":"MedicalClinic"');
    expect(html).toContain('30.0206');
    expect(html).toContain('https://eldomiaty.clinic/ar/branches/new-cairo');
  });
});
