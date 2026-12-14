import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { isPasswordStrong } from '../validate-password';

const { mockFindUnique, mockCreate, mockCreateSession, mockTransaction, mockAuditCreate } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockCreate: vi.fn(),
    mockCreateSession: vi.fn(),
    mockTransaction: vi.fn(),
    mockAuditCreate: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    user: { findUnique: mockFindUnique, create: mockCreate },
    userSession: { create: mockCreateSession },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/notifications/issue', () => ({
  issueVerificationFor: vi.fn().mockResolvedValue({
    tokenId: 'tok-1',
    rawToken: 'raw',
    outboxId: 'outbox-1',
  }),
}));

import { register } from '../auth';

beforeEach(() => {
  mockFindUnique.mockReset();
  mockCreate.mockReset();
  mockCreateSession.mockReset();
  mockTransaction.mockReset();
  mockAuditCreate.mockReset();
  mockFindUnique.mockResolvedValue(null);
  mockCreateSession.mockResolvedValue({ id: 's1' });
  mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      user: { create: mockCreate },
      authToken: { create: vi.fn().mockResolvedValue({ id: 'tok-1' }) },
      notificationOutbox: { create: vi.fn().mockResolvedValue({ id: 'outbox-1' }) },
      auditLog: { create: mockAuditCreate },
    })
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isPasswordStrong', () => {
  it.each([
    ['aaaaaaaa', false],
    ['AAAAAAAA', false],
    ['12345678', false],
    ['Abcdefg!', false],
    ['Password1', false],
    ['Password!', false],
    ['password1!', false],
    ['Password1!', true],
    ['S3cure!Pass', true],
  ])('returns %s for %s', (password: string, expected: boolean) => {
    expect(isPasswordStrong(password)).toBe(expected);
  });
});

describe('register', () => {
  it('rejects a weak password with 400/weak-password and creates no user row', async () => {
    await expect(
      register('Name', 'a@b.com', '12345678', 'aaaaaaaa', 'aaaaaaaa')
    ).rejects.toMatchObject({ status: 400, code: 'weak-password' });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('creates a user row for a compliant password', async () => {
    mockCreate.mockResolvedValue({
      id: 'u1', name: 'Name', email: 'a@b.com', phone: '12345678',
      emailVerified: false, phoneVerified: false, passwordHash: 'hash',
      role: 'USER', isPaid: false, isActive: true, locale: 'ar',
    });
    const result = await register('Name', 'a@b.com', '12345678', 'Password1!', 'Password1!');
    expect(mockCreate).toHaveBeenCalled();
    expect(result.userId).toBe('u1');
    expect(result.created).toBe(true);
  });
});
