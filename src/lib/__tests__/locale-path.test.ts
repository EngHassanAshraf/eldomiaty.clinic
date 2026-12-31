import { describe, expect, it } from 'vitest';
import {
  isPublicPathname,
  localeFromPathPrefix,
  localizedPublicPath,
  stripLocalePrefix,
} from '../locale';

describe('isPublicPathname', () => {
  it('covers the public surface only', () => {
    expect(isPublicPathname('/')).toBe(true);
    expect(isPublicPathname('/articles')).toBe(true);
    expect(isPublicPathname('/articles/some-slug')).toBe(true);
    expect(isPublicPathname('/appointments')).toBe(true);
    expect(isPublicPathname('/services')).toBe(true);
    expect(isPublicPathname('/services/icsi')).toBe(true);
    expect(isPublicPathname('/branches/mohandessin')).toBe(true);
    expect(isPublicPathname('/privacy')).toBe(true);
    expect(isPublicPathname('/terms')).toBe(true);
    expect(isPublicPathname('/servicesx')).toBe(false);
    expect(isPublicPathname('/login')).toBe(false);
    expect(isPublicPathname('/dashboard')).toBe(false);
    expect(isPublicPathname('/articlesx')).toBe(false);
  });
});

describe('localeFromPathPrefix / stripLocalePrefix', () => {
  it('reads exact ar/en segments only', () => {
    expect(localeFromPathPrefix('/en/articles/x')).toBe('en');
    expect(localeFromPathPrefix('/ar')).toBe('ar');
    expect(localeFromPathPrefix('/fr/articles')).toBeNull();
    expect(localeFromPathPrefix('/articles')).toBeNull();
    expect(localeFromPathPrefix('/')).toBeNull();
  });

  it('strips the prefix back to the bare path', () => {
    expect(stripLocalePrefix('/en/articles/x')).toBe('/articles/x');
    expect(stripLocalePrefix('/en')).toBe('/');
    expect(stripLocalePrefix('/en/')).toBe('/');
    expect(stripLocalePrefix('/articles')).toBe('/articles');
  });
});

describe('localizedPublicPath', () => {
  it('prefixes public paths, preserving query and hash', () => {
    expect(localizedPublicPath('/', 'en')).toBe('/en');
    expect(localizedPublicPath('/articles', 'ar')).toBe('/ar/articles');
    expect(localizedPublicPath('/articles?page=2', 'en')).toBe('/en/articles?page=2');
    expect(localizedPublicPath('/#about', 'en')).toBe('/en/#about');
    expect(localizedPublicPath('/appointments', 'ar')).toBe('/ar/appointments');
  });

  it('leaves private, external and already-prefixed paths untouched', () => {
    expect(localizedPublicPath('/login', 'en')).toBe('/login');
    expect(localizedPublicPath('/files', 'en')).toBe('/files');
    expect(localizedPublicPath('https://example.com/x', 'en')).toBe('https://example.com/x');
    expect(localizedPublicPath('#branches', 'en')).toBe('#branches');
    expect(localizedPublicPath('/en/articles', 'ar')).toBe('/en/articles');
  });
});
