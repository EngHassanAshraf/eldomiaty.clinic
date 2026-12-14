import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockCheckRateLimit, mockRegister, mockGetSystemSetting, mockAuditCreate } = vi.hoisted(
  () => ({
    mockCheckRateLimit: vi.fn(),
    mockRegister: vi.fn(),
    mockGetSystemSetting: vi.fn(),
    mockAuditCreate: vi.fn(),
  })
);

vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/rate-limit')>();
  return { ...actual, checkRateLimit: mockCheckRateLimit };
});

vi.mock('@/lib/auth/auth', () => ({
  register: mockRegister,
}));

vi.mock('@/lib/auth/cookies', () => ({
  setAuthCookies: (res: Response) => res,
}));

vi.mock('@/lib/settings/system-settings', () => ({
  getSystemSetting: mockGetSystemSetting,
  parseAllowRegistrations: (value: unknown) => (value === null ? true : Boolean(value)),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    systemSetting: { findUnique: mockGetSystemSetting },
    user: { create: vi.fn() },
    auditLog: { create: mockAuditCreate },
  },
}));

import { POST as registerPost } from '@/app/api/auth/register/route';

function registerRequest(email = 'patient@example.com'): NextRequest {
  return new NextRequest('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
    body: JSON.stringify({
      name: 'Patient',
      email,
      phone: '01000000000',
      password: 'Str0ng!Passw0rd',
      confirmPassword: 'Str0ng!Passw0rd',
    }),
  });
}

beforeEach(() => {
  mockCheckRateLimit.mockReset();
  mockRegister.mockReset();
  mockGetSystemSetting.mockReset();
  mockAuditCreate.mockReset();
  mockGetSystemSetting.mockResolvedValue(true);
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockRegister.mockResolvedValue({ created: true, userId: 'user-1' });
});

describe('POST /api/auth/register — rate limiting', () => {
  it('allows the request when the buckets are under their limits', async () => {
    const res = await registerPost(registerRequest());

    expect(res.status).toBe(202);
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it('returns 429 with a Retry-After header when a bucket is exhausted', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 300 });

    const res = await registerPost(registerRequest());

    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('300');
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('checks the email bucket before any existence lookup', async () => {
    await registerPost(registerRequest());

    const emailCall = mockCheckRateLimit.mock.calls.find(
      (call) => call[0].scope === 'register:email'
    );
    expect(emailCall).toBeDefined();
    expect(emailCall![0].identifier).toBe('patient@example.com');
  });

  it('checks the IP bucket and the email bucket', async () => {
    await registerPost(registerRequest());

    const scopes = mockCheckRateLimit.mock.calls.map((call) => call[0].scope);
    expect(scopes).toContain('register:ip');
    expect(scopes).toContain('register:email');
  });

  it('skips the IP bucket when the client IP is untrusted', async () => {
    const req = new NextRequest('http://localhost/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Patient',
        email: 'patient@example.com',
        phone: '01000000000',
        password: 'Str0ng!Passw0rd',
        confirmPassword: 'Str0ng!Passw0rd',
      }),
    });

    await registerPost(req);

    const scopes = mockCheckRateLimit.mock.calls.map((call) => call[0].scope);
    expect(scopes).not.toContain('register:ip');
    expect(scopes).toContain('register:email');
  });

  it('returns 503 when the rate-limit RPC is missing', async () => {
    mockCheckRateLimit.mockRejectedValue(
      Object.assign(new Error('function rate_limit_hit does not exist'), { code: '42883' })
    );

    const res = await registerPost(registerRequest());

    expect(res.status).toBe(503);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('fails open when the database is unreachable', async () => {
    mockCheckRateLimit.mockRejectedValue(
      Object.assign(new Error('terminating connection'), { code: '57P01' })
    );

    const res = await registerPost(registerRequest());

    expect(res.status).toBe(202);
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it('returns 403 when registration is disabled, without consulting the limiter', async () => {
    mockGetSystemSetting.mockResolvedValue(false);

    const res = await registerPost(registerRequest());

    expect(res.status).toBe(403);
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });
});
