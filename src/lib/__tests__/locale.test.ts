import { describe, expect, it } from 'vitest';
import { parseAcceptLanguage, parseLocale, LOCALE_COOKIE_NAME } from '../locale';

describe('parseLocale', () => {
  it('accepts the two supported locales', () => {
    expect(parseLocale('ar')).toBe('ar');
    expect(parseLocale('en')).toBe('en');
  });

  it('is case-insensitive and trims', () => {
    expect(parseLocale('  EN  ')).toBe('en');
    expect(parseLocale('AR')).toBe('ar');
  });

  it('matches a regional variant loosely', () => {
    expect(parseLocale('en-US')).toBe('en');
    expect(parseLocale('ar-EG')).toBe('ar');
    expect(parseLocale('en_GB')).toBe('en');
  });

  it('rejects an unsupported locale', () => {
    expect(parseLocale('fr')).toBeNull();
    expect(parseLocale('de-DE')).toBeNull();
  });

  it('rejects an empty or missing value', () => {
    expect(parseLocale('')).toBeNull();
    expect(parseLocale('   ')).toBeNull();
    expect(parseLocale(null)).toBeNull();
    expect(parseLocale(undefined)).toBeNull();
  });
});

describe('parseAcceptLanguage', () => {
  it('takes the first entry', () => {
    expect(parseAcceptLanguage('en-US,en;q=0.9,ar;q=0.8')).toBe('en');
  });

  it('falls through to a later entry when the first is unsupported', () => {
    expect(parseAcceptLanguage('fr-FR,ar;q=0.9')).toBe('ar');
  });

  it('ignores the q weights', () => {
    expect(parseAcceptLanguage('ar-EG;q=0.8,en;q=0.9')).toBe('ar');
  });

  it('returns null for an unsupported header', () => {
    expect(parseAcceptLanguage('fr-FR,de-DE')).toBeNull();
  });

  it('returns null for a missing header', () => {
    expect(parseAcceptLanguage(null)).toBeNull();
    expect(parseAcceptLanguage('')).toBeNull();
  });
});

describe('the locale cookie', () => {
  it('has a stable name', () => {
    expect(LOCALE_COOKIE_NAME).toBe('locale');
  });
});
