import { describe, expect, it } from 'vitest';
import { buildWhatsappLink } from '../ClinicContext';
import { CLINIC } from '../data';

describe('buildWhatsappLink', () => {
  it('strips the non-digits from the number', () => {
    const link = buildWhatsappLink('+20 (10) 667-46007');

    expect(link).toContain('wa.me/201066746007');
    expect(link).not.toContain('+');
  });

  it('keeps the pre-filled appointment message', () => {
    const link = buildWhatsappLink('+201066746007');

    expect(link).toContain('?text=');
    expect(link).toContain('book%20an%20appointment');
  });

  it('matches the constant link for the default number', () => {
    expect(buildWhatsappLink(CLINIC.whatsapp)).toBe(CLINIC.whatsappLink);
  });
});
