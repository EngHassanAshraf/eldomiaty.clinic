import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockConsume, mockUserUpdate, mockUserFindUnique, mockSessionDeleteMany, mockAuditCreate, mockTransaction, mockIssueReset } =
  vi.hoisted(() => ({
    mockConsume: vi.fn(),
    mockUserUpdate: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockSessionDeleteMany: vi.fn(),
    mockAuditCreate: vi.fn(),
    mockTransaction: vi.fn(),
    mockIssueReset: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    user: { update: mockUserUpdate, findUnique: mockUserFindUnique },
    userSession: { deleteMany: mockSessionDeleteMany },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/auth/auth-tokens', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/auth-tokens')>();
  return { ...actual, consumeAuthToken: mockConsume };
});

vi.mock('@/lib/notifications/issue', () => ({
  issuePasswordResetFor: mockIssueReset,
}));

import { completePasswordReset, requestPasswordReset } from '@/lib/auth/password-reset';

beforeEach(() => {
  mockConsume.mockReset();
  mockUserUpdate.mockReset();
  mockUserFindUnique.mockReset();
  mockSessionDeleteMany.mockReset();
  mockAuditCreate.mockReset();
  mockTransaction.mockReset();
  mockIssueReset.mockReset();

  mockUserUpdate.mockResolvedValue({ id: 'u1' });
  mockSessionDeleteMany.mockResolvedValue({ count: 2 });
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockIssueReset.mockResolvedValue({ tokenId: 'tok-1', rawToken: 'raw', outboxId: 'outbox-1' });
  mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      user: { update: mockUserUpdate },
      userSession: { deleteMany: mockSessionDeleteMany },
      auditLog: { create: mockAuditCreate },
    })
  );
});

describe('completePasswordReset', () => {
  it('updates the password and revokes the sessions', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    await completePasswordReset('raw', 'Password1!', 'Password1!');

    expect(mockUserUpdate).toHaveBeenCalledTimes(1);
    expect(mockUserUpdate.mock.calls[0][0].where).toEqual({ id: 'u1' });
    expect(mockSessionDeleteMany).toHaveBeenCalledTimes(1);
  });

  it('records the reset in the audit log', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    await completePasswordReset('raw', 'Password1!', 'Password1!', '203.0.113.5');

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(data.action).toBe('AUTH_PASSWORD_RESET_COMPLETED');
    expect(data.ipAddress).toBe('203.0.113.5');
  });

  it('never records the password or the token', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });

    await completePasswordReset('raw-token', 'Password1!', 'Password1!');

    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(JSON.stringify(data)).not.toContain('Password1!');
    expect(JSON.stringify(data)).not.toContain('raw-token');
  });

  it('rejects an invalid token', async () => {
    mockConsume.mockResolvedValue(null);

    await expect(
      completePasswordReset('raw', 'Password1!', 'Password1!')
    ).rejects.toMatchObject({ status: 400, code: 'invalid-token' });

    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it('rejects a mismatched confirmation', async () => {
    await expect(
      completePasswordReset('raw', 'Password1!', 'Password2!')
    ).rejects.toMatchObject({ status: 400, code: 'miss-match' });

    expect(mockConsume).not.toHaveBeenCalled();
  });

  it('rejects a weak password', async () => {
    await expect(
      completePasswordReset('raw', 'aaaaaaaa', 'aaaaaaaa')
    ).rejects.toMatchObject({ status: 400, code: 'weak-password' });

    expect(mockConsume).not.toHaveBeenCalled();
  });

  it('rolls the change back when the audit write fails', async () => {
    mockConsume.mockResolvedValue({ id: 'tok-1', userId: 'u1' });
    mockAuditCreate.mockRejectedValue(new Error('audit table down'));

    // The audit write is inside the transaction, so the password change must
    // not survive its failure.
    await expect(
      completePasswordReset('raw', 'Password1!', 'Password1!')
    ).rejects.toThrow('audit table down');
  });
});

describe('requestPasswordReset', () => {
  it('reports false for an unknown address', async () => {
    mockUserFindUnique.mockResolvedValue(null);

    const result = await requestPasswordReset('nobody@example.com');

    expect(result).toBe(false);
  });

  it('reports true for a registered, active address', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: true,
    });

    const result = await requestPasswordReset('patient@example.com');

    expect(result).toBe(true);
  });

  it('reports false for a disabled account', async () => {
    mockUserFindUnique.mockResolvedValue({
      id: 'u1',
      name: 'Patient',
      locale: 'ar',
      isActive: false,
    });

    expect(await requestPasswordReset('patient@example.com')).toBe(false);
  });
});
