import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockCheckRateLimit, mockLogin, mockGetSystemSetting, mockAuditCreate } = vi.hoisted(
  () => ({
    mockCheckRateLimit: vi.fn(),
    mockLogin: vi.fn(),
    mockGetSystemSetting: vi.fn(),
    mockAuditCreate: vi.fn(),
  })
);

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    systemSetting: { findUnique: mockGetSystemSetting },
    auditLog: { create: mockAuditCreate },
  },
}));

vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/rate-limit')>();
  return { ...actual, checkRateLimit: mockCheckRateLimit };
});

vi.mock('@/lib/auth/auth', () => ({
  login: mockLogin,
}));

vi.mock('@/lib/auth/cookies', () => ({
  setAuthCookies: (res: Response) => res,
}));

vi.mock('@/lib/settings/system-settings', () => ({
  getSystemSetting: mockGetSystemSetting,
  parseAllowRegistrations: (value: unknown) => (value === null ? true : Boolean(value)),
}));

import { POST as loginPost } from '@/app/api/auth/login/route';

function loginRequest(email = 'patient@example.com'): NextRequest {
  return new NextRequest('http://localhost/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
    body: JSON.stringify({ email, password: 'Str0ng!Passw0rd' }),
  });
}

beforeEach(() => {
  mockCheckRateLimit.mockReset();
  mockLogin.mockReset();
  mockGetSystemSetting.mockReset();
  mockAuditCreate.mockReset();
  mockGetSystemSetting.mockResolvedValue(true);
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 4, retryAfterSeconds: 0 });
  mockLogin.mockResolvedValue({
    user: {
      id: 'user-1',
      name: 'Patient',
      email: 'patient@example.com',
      phone: '01000000000',
      emailVerified: false,
      phoneVerified: false,
      role: 'USER',
      isPaid: false,
      isActive: true,
    },
    accessToken: 'access',
    refreshToken: 'refresh',
  });
});

describe('POST /api/auth/login — rate limiting', () => {
  it('allows the request when the buckets are under their limits', async () => {
    const res = await loginPost(loginRequest());

    expect(res.status).toBe(200);
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('returns 429 with a Retry-After header when a bucket is exhausted', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 120 });

    const res = await loginPost(loginRequest());

    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('120');
  });

  it('does not perform the bcrypt comparison when throttled', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 60 });

    await loginPost(loginRequest());

    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('never names the bucket that was hit in the 429 body', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 60 });

    const res = await loginPost(loginRequest());
    const body = await res.json();

    expect(body.error).toBe('rate-limited');
    expect(JSON.stringify(body)).not.toContain('email');
    expect(JSON.stringify(body)).not.toContain('ip');
  });

  it('checks the IP bucket and the email bucket', async () => {
    await loginPost(loginRequest());

    const scopes = mockCheckRateLimit.mock.calls.map((call) => call[0].scope);
    expect(scopes).toContain('login:ip');
    expect(scopes).toContain('login:email');
  });

  it('skips the IP bucket when the client IP is untrusted', async () => {
    const req = new NextRequest('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'patient@example.com', password: 'Str0ng!Passw0rd' }),
    });

    await loginPost(req);

    const scopes = mockCheckRateLimit.mock.calls.map((call) => call[0].scope);
    expect(scopes).not.toContain('login:ip');
    expect(scopes).toContain('login:email');
  });

  it('returns 503 when the rate-limit RPC is missing', async () => {
    mockCheckRateLimit.mockRejectedValue(
      Object.assign(new Error('relation "rate_limit_hit" does not exist'), { code: '42P01' })
    );

    const res = await loginPost(loginRequest());

    expect(res.status).toBe(503);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('does not disclose the SQLSTATE in the 503 body', async () => {
    mockCheckRateLimit.mockRejectedValue(
      Object.assign(new Error('relation "rate_limit_hit" does not exist'), { code: '42P01' })
    );

    const res = await loginPost(loginRequest());
    const body = await res.json();

    expect(JSON.stringify(body)).not.toContain('42P01');
    expect(body.requestId).toEqual(expect.any(String));
  });

  it('fails open when the database is unreachable', async () => {
    mockCheckRateLimit.mockRejectedValue(
      Object.assign(new Error('connection refused'), { code: '08006' })
    );

    const res = await loginPost(loginRequest());

    expect(res.status).toBe(200);
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('returns 400 for a malformed request before touching the limiter', async () => {
    const req = new NextRequest('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'patient@example.com' }),
    });

    const res = await loginPost(req);

    expect(res.status).toBe(400);
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });
});
