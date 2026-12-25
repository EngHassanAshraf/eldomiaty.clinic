import { describe, expect, it } from 'vitest';
import { normalizeEmail, normalizePhone } from '../normalize';
import { normalizeEmail as fromAuthEmail, normalizePhone as fromAuthPhone } from '../auth';
import { normalizeEmail as fromRateLimitEmail, normalizePhone as fromRateLimitPhone } from '../rate-limit';

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Patient@Example.COM ')).toBe('patient@example.com');
  });
});

describe('normalizePhone (Egyptian unification)', () => {
  it('collapses international forms to the national form', () => {
    expect(normalizePhone('+201012345678')).toBe('01012345678');
    expect(normalizePhone('00201012345678')).toBe('01012345678');
    expect(normalizePhone('201012345678')).toBe('01012345678');
    expect(normalizePhone('01012345678')).toBe('01012345678');
  });

  it('strips spaces, dashes and parentheses', () => {
    expect(normalizePhone(' 0101 234-5678 ')).toBe('01012345678');
  });
});

describe('single shared implementation', () => {
  it('auth.ts and rate-limit.ts re-export the same functions', () => {
    expect(fromAuthEmail).toBe(normalizeEmail);
    expect(fromAuthPhone).toBe(normalizePhone);
    expect(fromRateLimitEmail).toBe(normalizeEmail);
    expect(fromRateLimitPhone).toBe(normalizePhone);
  });
});
