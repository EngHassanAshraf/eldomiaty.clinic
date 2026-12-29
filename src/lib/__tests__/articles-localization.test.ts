import { describe, expect, it } from 'vitest';
import { localizedCoverAlt } from '../articles-localization';

const base = {
  titleAr: 'العنوان العربي',
  titleEn: 'English Title',
  excerptAr: null,
  excerptEn: null,
  bodyAr: 'نص',
  bodyEn: 'Body',
};

describe('localizedCoverAlt', () => {
  it('uses the authored English alt on English pages', () => {
    expect(
      localizedCoverAlt({ ...base, coverImageAltEn: 'A chart', coverImageAltAr: 'رسم' }, 'en'),
    ).toBe('A chart');
  });

  it('uses the authored Arabic alt on Arabic pages', () => {
    expect(
      localizedCoverAlt({ ...base, coverImageAltEn: 'A chart', coverImageAltAr: 'رسم' }, 'ar'),
    ).toBe('رسم');
  });

  it('falls back to titleEn when the English alt is missing', () => {
    expect(localizedCoverAlt({ ...base, coverImageAltEn: null }, 'en')).toBe('English Title');
  });

  it('falls back to the Arabic title when the Arabic alt is missing', () => {
    expect(localizedCoverAlt(base, 'ar')).toBe('العنوان العربي');
  });

  it('treats a blank alt as missing', () => {
    expect(localizedCoverAlt({ ...base, coverImageAltEn: '   ' }, 'en')).toBe('English Title');
  });
});
