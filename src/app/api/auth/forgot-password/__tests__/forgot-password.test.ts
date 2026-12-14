import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockFindUnique, mockUserFindUnique, mockIssue, mockCheckRateLimit, mockAuditCreate } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockIssue: vi.fn(),
    mockCheckRateLimit: vi.fn(),
    mockAuditCreate: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    systemSetting: { findUnique: mockFindUnique },
    user: { findUnique: mockUserFindUnique },
    auditLog: { create: mockAuditCreate },
  },
}));

vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/rate-limit')>();
  return { ...actual, checkRateLimit: mockCheckRateLimit };
});

vi.mock('@/lib/notifications/issue', () => ({
  issuePasswordResetFor: mockIssue,
}));

import { POST as forgotPasswordPost } from '@/app/api/auth/forgot-password/route';

function forgotRequest(email = 'patient@example.com'): NextRequest {
  return new NextRequest('http://localhost/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

beforeEach(() => {
  mockFindUnique.mockReset();
  mockUserFindUnique.mockReset();
  mockIssue.mockReset();
  mockCheckRateLimit.mockReset();
  mockAuditCreate.mockReset();
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockIssue.mockResolvedValue({ tokenId: 'tok-1', rawToken: 'raw', outboxId: 'outbox-1' });
});

describe('POST /api/auth/forgot-password — no account enumeration', () => {
  it('answers 202 for a registered address', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: true,
    });

    const res = await forgotPasswordPost(forgotRequest());

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: 'accepted' });
  });

  it('answers the identical response for an unknown address', async () => {
    mockUserFindUnique.mockResolvedValue(null);

    const res = await forgotPasswordPost(forgotRequest('nobody@example.com'));

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: 'accepted' });
  });

  it('produces byte-identical responses for a known and an unknown address', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: true,
    });
    const knownRes = await forgotPasswordPost(forgotRequest());
    const knownBody = await knownRes.text();

    mockUserFindUnique.mockResolvedValue(null);
    const unknownRes = await forgotPasswordPost(forgotRequest('nobody@example.com'));
    const unknownBody = await unknownRes.text();

    expect(unknownRes.status).toBe(knownRes.status);
    expect(unknownBody).toBe(knownBody);
  });

  it('issues a link only for a registered address', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: true,
    });
    await forgotPasswordPost(forgotRequest());
    expect(mockIssue).toHaveBeenCalledTimes(1);

    mockIssue.mockClear();
    mockUserFindUnique.mockResolvedValue(null);
    await forgotPasswordPost(forgotRequest('nobody@example.com'));
    expect(mockIssue).not.toHaveBeenCalled();
  });

  it('issues no link for a disabled account', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: false,
    });

    const res = await forgotPasswordPost(forgotRequest());

    expect(res.status).toBe(202);
    expect(mockIssue).not.toHaveBeenCalled();
  });

  it('records the true reason in the audit log, not in the response', async () => {
    mockUserFindUnique.mockResolvedValue(null);

    const res = await forgotPasswordPost(forgotRequest());

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(data.action).toBe('AUTH_PASSWORD_RESET_REQUESTED');
    expect(data.metadata).toEqual({ issued: false });

    expect(JSON.stringify(await res.json())).not.toContain('issued');
  });

  it('does not put the address in the audit metadata', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: true,
    });

    await forgotPasswordPost(forgotRequest('patient@example.com'));

    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(JSON.stringify(data.metadata)).not.toContain('patient@example.com');
  });

  it('returns 400 for a malformed request', async () => {
    const req = new NextRequest('http://localhost/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });

    const res = await forgotPasswordPost(req);

    expect(res.status).toBe(400);
  });

  it('returns 429 when the limiter refuses the request', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 300 });

    const res = await forgotPasswordPost(forgotRequest());

    expect(res.status).toBe(429);
    expect(mockIssue).not.toHaveBeenCalled();
  });
});
