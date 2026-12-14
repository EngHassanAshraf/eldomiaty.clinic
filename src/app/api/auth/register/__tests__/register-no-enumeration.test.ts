import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockFindUnique, mockCreate, mockTransaction, mockCheckRateLimit, mockGetSystemSetting, mockIssueVerification, mockAuditCreate } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockCreate: vi.fn(),
    mockTransaction: vi.fn(),
    mockCheckRateLimit: vi.fn(),
    mockGetSystemSetting: vi.fn(),
    mockIssueVerification: vi.fn(),
    mockAuditCreate: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    user: { findUnique: mockFindUnique, create: mockCreate },
    userSession: { create: vi.fn() },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/rate-limit')>();
  return { ...actual, checkRateLimit: mockCheckRateLimit };
});

vi.mock('@/lib/settings/system-settings', () => ({
  getSystemSetting: mockGetSystemSetting,
  parseAllowRegistrations: (value: unknown) => (value === null ? true : Boolean(value)),
}));

vi.mock('@/lib/notifications/issue', () => ({
  issueVerificationFor: mockIssueVerification,
  issueVerificationBestEffort: mockIssueVerification,
}));

import { POST as registerPost } from '@/app/api/auth/register/route';

const EXISTING_USER = {
  id: 'u1',
  name: 'Patient',
  email: 'patient@example.com',
  phone: '01000000000',
  emailVerified: false,
  phoneVerified: false,
  passwordHash: 'hash',
  role: 'USER' as const,
  isPaid: false,
  isActive: true,
  locale: 'ar',
};

function registrationRequest(email = 'patient@example.com'): NextRequest {
  return new NextRequest('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Patient',
      email,
      phone: '01000000000',
      password: 'Password1!',
      confirmPassword: 'Password1!',
    }),
  });
}

beforeEach(() => {
  mockFindUnique.mockReset();
  mockCreate.mockReset();
  mockTransaction.mockReset();
  mockCheckRateLimit.mockReset();
  mockGetSystemSetting.mockReset();
  mockIssueVerification.mockReset();
  mockAuditCreate.mockReset();

  mockGetSystemSetting.mockResolvedValue(true);
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  mockIssueVerification.mockResolvedValue({
    tokenId: 'tok-1',
    rawToken: 'raw',
    outboxId: 'outbox-1',
  });
  mockCreate.mockResolvedValue(EXISTING_USER);
  mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      user: { create: mockCreate },
      authToken: { create: vi.fn().mockResolvedValue({ id: 'tok-1' }) },
      notificationOutbox: { create: vi.fn().mockResolvedValue({ id: 'outbox-1' }) },
      auditLog: { create: mockAuditCreate },
    })
  );
});

describe('POST /api/auth/register — no account enumeration', () => {
  it('answers 202 for a new address', async () => {
    mockFindUnique.mockResolvedValue(null);

    const res = await registerPost(registrationRequest('new@example.com'));

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: 'accepted' });
  });

  it('answers 202 for an already-registered address', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    const res = await registerPost(registrationRequest());

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: 'accepted' });
  });

  it('produces byte-identical responses for a new and an existing address', async () => {
    mockFindUnique.mockResolvedValue(null);
    const newRes = await registerPost(registrationRequest('new@example.com'));
    const newBody = await newRes.text();
    const newHeaders = newRes.headers.get('set-cookie');

    mockFindUnique.mockResolvedValue(EXISTING_USER);
    const existingRes = await registerPost(registrationRequest());
    const existingBody = await existingRes.text();
    const existingHeaders = existingRes.headers.get('set-cookie');

    expect(existingRes.status).toBe(newRes.status);
    expect(existingBody).toBe(newBody);
    expect(existingHeaders).toBe(newHeaders);
  });

  it('sets no auth cookies for a new address', async () => {
    mockFindUnique.mockResolvedValue(null);

    const res = await registerPost(registrationRequest('new@example.com'));

    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('sets no auth cookies for an existing address', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    const res = await registerPost(registrationRequest());

    // Setting cookies here would hand an unauthenticated caller who knows a
    // registered email a valid session for that account.
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('does not create a second account for an existing address', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    await registerPost(registrationRequest());

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('does not change the password, active flag, paid flag or verified flag of an existing account', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    await registerPost(registrationRequest());

    // The only write permitted on the existing-account path is the
    // verification issuance.
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockIssueVerification).toHaveBeenCalledTimes(1);
  });

  it('issues a verification link for an existing address', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    await registerPost(registrationRequest());

    expect(mockIssueVerification).toHaveBeenCalledTimes(1);
    expect(mockIssueVerification.mock.calls[0][0].userId).toBe('u1');
  });

  it('issues a verification link for a new address', async () => {
    mockFindUnique.mockResolvedValue(null);

    await registerPost(registrationRequest('new@example.com'));

    expect(mockIssueVerification).toHaveBeenCalledTimes(1);
  });

  it('records the true reason in the audit log, not in the response', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    const res = await registerPost(registrationRequest());

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(data.action).toBe('AUTH_REGISTERED');
    expect(data.metadata).toEqual({ created: false });

    expect(JSON.stringify(await res.json())).not.toContain('created');
  });

  it('does not throw a 400 "exist" for a registered address', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);

    const res = await registerPost(registrationRequest());

    expect(res.status).not.toBe(400);
    expect(await res.json()).not.toHaveProperty('error', 'exist');
  });

  it('still rejects a malformed request with 400', async () => {
    mockFindUnique.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com' }),
    });

    const res = await registerPost(req);

    expect(res.status).toBe(400);
  });

  it('rejects a weak password with 400 for both a new and an existing address', async () => {
    const weakRequest = () =>
      new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Patient',
          email: 'patient@example.com',
          phone: '01000000000',
          password: 'aaaaaaaa',
          confirmPassword: 'aaaaaaaa',
        }),
      });

    mockFindUnique.mockResolvedValue(null);
    const newRes = await registerPost(weakRequest());

    mockFindUnique.mockResolvedValue(EXISTING_USER);
    const existingRes = await registerPost(weakRequest());

    expect(newRes.status).toBe(400);
    expect(existingRes.status).toBe(400);
  });
});
