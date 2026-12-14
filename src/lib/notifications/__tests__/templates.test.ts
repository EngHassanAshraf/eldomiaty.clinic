import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildOneTimeLink,
  emailVerification,
  escapeHtml,
  passwordReset,
  paymentApproved,
  paymentRejected,
  resolveLocale,
} from '../templates';

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('escapeHtml', () => {
  it('escapes the characters that break out of HTML', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;'
    );
  });

  it('escapes quotes so an attribute cannot be closed', () => {
    expect(escapeHtml('" onload="x')).toBe('&quot; onload=&quot;x');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });
});

describe('paymentApproved', () => {
  it('renders an Arabic variant', () => {
    const message = paymentApproved({ locale: 'ar', patientName: 'مريضة' });

    expect(message.subject).toBe('تم قبول طلب الدفع');
    expect(message.html).toContain('مريضة');
    expect(message.text).toContain('مريضة');
  });

  it('renders an English variant', () => {
    const message = paymentApproved({ locale: 'en', patientName: 'Patient' });

    expect(message.subject).toBe('Your payment request was approved');
    expect(message.html).toContain('Patient');
  });

  it('escapes a patient name containing a script tag', () => {
    const message = paymentApproved({
      locale: 'en',
      patientName: '<script>alert(1)</script>',
    });

    expect(message.html).not.toContain('<script>');
    expect(message.html).toContain('&lt;script&gt;');
  });

  it('renders byte-identical output for the same inputs', () => {
    const params = { locale: 'en' as const, patientName: 'Patient' };
    expect(paymentApproved(params)).toEqual(paymentApproved(params));
  });
});

describe('paymentRejected', () => {
  it('escapes the admin note', () => {
    const message = paymentRejected({
      locale: 'en',
      patientName: 'Patient',
      reason: '<img src=x onerror=alert(1)>',
    });

    expect(message.html).not.toContain('<img');
    expect(message.html).toContain('&lt;img');
  });

  it('renders byte-identical output for the same inputs', () => {
    const params = { locale: 'en' as const, patientName: 'Patient', reason: 'Wrong amount' };
    expect(paymentRejected(params)).toEqual(paymentRejected(params));
  });
});

describe('emailVerification', () => {
  it('includes the link with the token', () => {
    const message = emailVerification({
      locale: 'en',
      patientName: 'Patient',
      rawToken: 'raw-token-value',
      appUrl: 'https://example.com',
    });

    expect(message.html).toContain('raw-token-value');
    expect(message.text).toContain('raw-token-value');
  });

  it('does not disclose whether the address was already registered', () => {
    const message = emailVerification({
      locale: 'en',
      patientName: 'Patient',
      rawToken: 'raw-token-value',
      appUrl: 'https://example.com',
    });

    expect(message.html.toLowerCase()).not.toContain('already registered');
    expect(message.text.toLowerCase()).not.toContain('already registered');
  });

  it('renders byte-identical output for the same inputs', () => {
    const params = {
      locale: 'en' as const,
      patientName: 'Patient',
      rawToken: 'raw-token-value',
      appUrl: 'https://example.com',
    };
    expect(emailVerification(params)).toEqual(emailVerification(params));
  });
});

describe('passwordReset', () => {
  it('includes the link with the token', () => {
    const message = passwordReset({
      locale: 'ar',
      patientName: 'مريضة',
      rawToken: 'raw-token-value',
      appUrl: 'https://example.com',
    });

    expect(message.html).toContain('raw-token-value');
  });

  it('renders byte-identical output for the same inputs', () => {
    const params = {
      locale: 'ar' as const,
      patientName: 'مريضة',
      rawToken: 'raw-token-value',
      appUrl: 'https://example.com',
    };
    expect(passwordReset(params)).toEqual(passwordReset(params));
  });
});

describe('buildOneTimeLink', () => {
  it('builds a link with an encoded token', () => {
    const link = buildOneTimeLink('https://example.com', 'reset-password', 'a b&c');
    expect(link).toBe('https://example.com/reset-password?token=a%20b%26c');
  });

  it('strips a trailing slash from the base URL', () => {
    expect(buildOneTimeLink('https://example.com/', 'verify-email', 't')).toBe(
      'https://example.com/verify-email?token=t'
    );
  });
});

describe('resolveLocale', () => {
  it('resolves en to en', () => {
    expect(resolveLocale('en')).toBe('en');
  });

  it('falls back to ar for anything else', () => {
    expect(resolveLocale('ar')).toBe('ar');
    expect(resolveLocale(null)).toBe('ar');
    expect(resolveLocale(undefined)).toBe('ar');
    expect(resolveLocale('fr')).toBe('ar');
  });
});
