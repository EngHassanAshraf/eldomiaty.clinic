import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQueryRaw } = vi.hoisted(() => ({
  mockQueryRaw: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { $queryRaw: mockQueryRaw },
}));

import {
  RATE_LIMIT_SCOPES,
  buildBucketKey,
  checkRateLimit,
  classifyRateLimitError,
  getRateLimitSalt,
  normalizeEmail,
  normalizeIp,
  normalizePhone,
} from '../rate-limit';

const SALT = 'a'.repeat(64);

beforeEach(() => {
  mockQueryRaw.mockReset();
  process.env.RATE_LIMIT_SALT = SALT;
});

afterEach(() => {
  delete process.env.RATE_LIMIT_SALT;
});

describe('getRateLimitSalt', () => {
  it('throws when the salt is missing', () => {
    delete process.env.RATE_LIMIT_SALT;
    expect(() => getRateLimitSalt()).toThrow(/RATE_LIMIT_SALT is missing/);
  });

  it('throws when the salt is shorter than 32 characters', () => {
    process.env.RATE_LIMIT_SALT = 'x'.repeat(31);
    expect(() => getRateLimitSalt()).toThrow(/too short/);
  });

  it('returns the salt when it is long enough', () => {
    expect(getRateLimitSalt()).toBe(SALT);
  });
});

describe('normalisation', () => {
  it('normalises emails by trimming and lowercasing', () => {
    expect(normalizeEmail('  Patient@Example.COM ')).toBe('patient@example.com');
  });

  it('normalises phones to the Egyptian national form', () => {
    expect(normalizePhone('+20 (10) 1234-5678')).toBe('01012345678');
  });

  it('leaves an IPv4 dotted quad as-is', () => {
    expect(normalizeIp('192.168.1.10')).toBe('192.168.1.10');
  });

  it('compresses the longest zero run of an IPv6 address', () => {
    expect(normalizeIp('2001:0db8:0000:0000:0000:0000:0000:0001')).toBe('2001:db8::1');
    expect(normalizeIp('2001:DB8::1')).toBe('2001:db8::1');
  });
});

describe('buildBucketKey', () => {
  it('produces the same key for the same input', () => {
    const a = buildBucketKey('login:email', 'patient@example.com');
    const b = buildBucketKey('login:email', 'patient@example.com');
    expect(a).toBe(b);
  });

  it('produces the same key regardless of case and surrounding whitespace', () => {
    const a = buildBucketKey('login:email', 'Patient@Example.com');
    const b = buildBucketKey('login:email', '  patient@example.com  ');
    expect(a).toBe(b);
  });

  it('produces different keys for the same identifier under different scopes', () => {
    const a = buildBucketKey('login:email', 'patient@example.com');
    const b = buildBucketKey('forgot:email', 'patient@example.com');
    expect(a).not.toBe(b);
  });

  it('produces a different key for the audit namespace than for the login bucket', () => {
    const a = buildBucketKey('login:email', 'patient@example.com');
    const b = buildBucketKey('audit:email', 'patient@example.com');
    expect(a).not.toBe(b);
  });

  it('is a 64-character hex digest', () => {
    const key = buildBucketKey('login:ip', '192.168.1.10');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
  });

  it('does not contain the raw identifier', () => {
    const key = buildBucketKey('login:email', 'patient@example.com');
    expect(key).not.toContain('patient');
    expect(key).not.toContain('example.com');
  });

  it('throws when the salt is missing rather than falling back to an unkeyed hash', () => {
    delete process.env.RATE_LIMIT_SALT;
    expect(() => buildBucketKey('login:email', 'patient@example.com')).toThrow();
  });

  it('changes completely when the salt changes', () => {
    const a = buildBucketKey('login:email', 'patient@example.com');
    process.env.RATE_LIMIT_SALT = 'b'.repeat(64);
    const b = buildBucketKey('login:email', 'patient@example.com');
    expect(a).not.toBe(b);
  });
});

describe('classifyRateLimitError', () => {
  it.each(['42P01', '42883', '42501', '3F000'])(
    'treats SQLSTATE %s as a deployment defect (fail closed)',
    (code) => {
      expect(classifyRateLimitError(Object.assign(new Error('x'), { code }))).toEqual({
        kind: 'unavailable',
        sqlstate: code,
      });
    }
  );

  it.each(['57P01', '08006', '08003', '08000', '53300'])(
    'treats SQLSTATE %s as a transient outage (fail open)',
    (code) => {
      expect(classifyRateLimitError(Object.assign(new Error('x'), { code }))).toEqual({
        kind: 'outage',
        sqlstate: code,
      });
    }
  );

  it('never classifies by message text', () => {
    const misleading = Object.assign(new Error('relation "rate_limit_hit" does not exist'), {
      code: '08006',
    });
    expect(classifyRateLimitError(misleading).kind).toBe('outage');
  });

  it('treats an unknown or missing code as a deployment defect', () => {
    expect(classifyRateLimitError(new Error('boom')).kind).toBe('unavailable');
    expect(classifyRateLimitError(Object.assign(new Error('boom'), { code: 'ZZ999' })).kind).toBe(
      'unavailable'
    );
  });
});

describe('checkRateLimit', () => {
  it('returns the decision from the RPC row', async () => {
    mockQueryRaw.mockResolvedValue([{ allowed: true, remaining: 4, retry_after_seconds: 0 }]);

    const result = await checkRateLimit({
      scope: 'login:email',
      identifier: 'patient@example.com',
      limit: 5,
      windowSeconds: 900,
    });

    expect(result).toEqual({ allowed: true, remaining: 4, retryAfterSeconds: 0 });
  });

  it('passes the values as bound parameters, not as interpolated SQL', async () => {
    mockQueryRaw.mockResolvedValue([{ allowed: true, remaining: 1, retry_after_seconds: 0 }]);

    await checkRateLimit({
      scope: 'login:email',
      identifier: "patient@example.com'; DROP TABLE users; --",
      limit: 5,
      windowSeconds: 900,
    });

    // The tagged template hands the driver the raw values separately; the
    // identifier is never part of the statement text.
    const [strings, ...values] = mockQueryRaw.mock.calls[0];
    const statement = strings.join('?');
    expect(statement).not.toContain('DROP TABLE');
    expect(statement).toContain('rate_limit_hit');
    expect(values[0]).toBe(
      buildBucketKey('login:email', "patient@example.com'; DROP TABLE users; --")
    );
    expect(values[1]).toBe(5);
    expect(values[2]).toBe(900);
  });

  it('throws when the RPC returns no rows', async () => {
    mockQueryRaw.mockResolvedValue([]);

    await expect(
      checkRateLimit({ scope: 'login:ip', identifier: '1.2.3.4', limit: 5, windowSeconds: 60 })
    ).rejects.toThrow(/no rows/);
  });
});

describe('RATE_LIMIT_SCOPES', () => {
  it('is a closed set that contains no free text', () => {
    expect(RATE_LIMIT_SCOPES).toContain('login:ip');
    expect(RATE_LIMIT_SCOPES).toContain('register:email');
    expect(RATE_LIMIT_SCOPES).toContain('forgot:email');
    expect(RATE_LIMIT_SCOPES).toContain('article-view:ip');
    for (const scope of RATE_LIMIT_SCOPES) {
      expect(scope).toMatch(/^[a-z-]+:[a-z]+$/);
    }
  });
});
