import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockConsume, mockUserUpdate, mockAuditCreate, mockTransaction } = vi.hoisted(() => ({
  mockConsume: vi.fn(),
  mockUserUpdate: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    user: { update: mockUserUpdate },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/auth/auth-tokens', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/auth-tokens')>();
  return { ...actual, consumeAuthToken: mockConsume };
});

import { POST as verifyEmailPost } from '@/app/api/auth/verify-email/route';

function verifyRequest(token = 'raw-token'): NextRequest {
  return new NextRequest('http://localhost/api/auth/verify-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  });
}

beforeEach(() => {
  mockConsume.mockReset();
  mockUserUpdate.mockReset();
  mockAuditCreate.mockReset();
  mockTransaction.mockReset();

  mockUserUpdate.mockResolvedValue({ id: 'u1' });
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      user: { update: mockUserUpdate },
      auditLog: { create: mockAuditCreate },
    })
  );
});

describe('POST /api/auth/verify-email', () => {
  it('verifies the address for a valid token', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    const res = await verifyEmailPost(verifyRequest());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'verified' });
    expect(mockUserUpdate).toHaveBeenCalledTimes(1);
    expect(mockUserUpdate.mock.calls[0][0].data).toEqual({ emailVerified: true });
  });

  it('records the verification in the audit log', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    await verifyEmailPost(verifyRequest());

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    expect(mockAuditCreate.mock.calls[0][0].data.action).toBe('AUTH_EMAIL_VERIFIED');
  });

  it('rejects an invalid token without touching the user', async () => {
    mockConsume.mockResolvedValue(null);

    const res = await verifyEmailPost(verifyRequest());

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'invalid-token' });
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it('returns 400 for a malformed request', async () => {
    const req = new NextRequest('http://localhost/api/auth/verify-email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });

    const res = await verifyEmailPost(req);

    expect(res.status).toBe(400);
    expect(mockConsume).not.toHaveBeenCalled();
  });

  it('never records the token', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    await verifyEmailPost(verifyRequest('super-secret-token'));

    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(JSON.stringify(data)).not.toContain('super-secret-token');
  });
});
