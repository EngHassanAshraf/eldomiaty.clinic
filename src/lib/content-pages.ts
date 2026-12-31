import { BRANCHES_I18N, resources, type Locale } from './i18n';
import { CLINIC } from './data';

/**
 * The static public content surface added in SEO stage 5: service and
 * branch landing pages plus the legal pages. Everything here is derived
 * from copy and data the site already publishes (resources.services,
 * BRANCHES_I18N, CLINIC) — no new medical claims are invented.
 */

export type ServiceKey = keyof (typeof resources)['ar']['services'];

/** URL slug → the detailed copy key in `resources.services`. */
export const SERVICE_SLUGS: Record<string, ServiceKey> = {
  endoscopy: 'endoscopy',
  icsi: 'icsi',
  oncology: 'oncology',
  'high-risk-pregnancy': 'highRiskPregnancy',
};

export const SERVICE_SLUG_LIST = Object.keys(SERVICE_SLUGS);

export function isServiceSlug(slug: string): slug is keyof typeof SERVICE_SLUGS {
  return slug in SERVICE_SLUGS;
}

export function serviceCopy(locale: Locale, slug: string) {
  const key = SERVICE_SLUGS[slug];
  return key ? resources[locale].services[key] : null;
}

/** Branch URL slugs in the same order as BRANCHES_I18N (ids 1–4). */
export const BRANCH_SLUGS: Record<number, string> = {
  1: 'new-cairo',
  2: 'mohandessin',
  3: 'nasr-city',
  4: 'madinaty',
};

export const BRANCH_SLUG_LIST = Object.values(BRANCH_SLUGS);

export interface BranchPageData {
  slug: string;
  /** Index into BRANCHES_I18N / CLINIC.locations (same order/id). */
  index: number;
  branch: (typeof BRANCHES_I18N)[number];
  coords: { lat: number; lng: number };
}

export function branchBySlug(slug: string): BranchPageData | null {
  const entry = Object.entries(BRANCH_SLUGS).find(([, s]) => s === slug);
  if (!entry) return null;
  const id = Number(entry[0]);
  const index = BRANCHES_I18N.findIndex(b => b.id === id);
  if (index === -1) return null;
  return { slug, index, branch: BRANCHES_I18N[index], coords: CLINIC.locations[index] };
}

export function branchSlugForId(id: number): string {
  return BRANCH_SLUGS[id] ?? '';
}
