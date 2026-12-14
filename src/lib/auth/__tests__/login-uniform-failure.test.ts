import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindUnique, mockCreate, mockTransaction, mockVerifyPassword, mockVerifyDummy } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockCreate: vi.fn(),
    mockTransaction: vi.fn(),
    mockVerifyPassword: vi.fn(),
    mockVerifyDummy: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    user: { findUnique: mockFindUnique, create: mockCreate },
    userSession: { create: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: mockTransaction,
  },
}));

vi.mock('../password', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../password')>();
  return {
    ...actual,
    verifyPassword: mockVerifyPassword,
    verifyPasswordDummy: mockVerifyDummy,
  };
});

vi.mock('@/lib/notifications/issue', () => ({
  issueVerificationFor: vi.fn().mockResolvedValue({
    tokenId: 'tok-1',
    rawToken: 'raw',
    outboxId: 'outbox-1',
  }),
}));

import { login } from '../auth';
import { HttpError } from '@/lib/api/http-error';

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

beforeEach(() => {
  mockFindUnique.mockReset();
  mockCreate.mockReset();
  mockTransaction.mockReset();
  mockVerifyPassword.mockReset();
  mockVerifyDummy.mockReset();
  mockVerifyPassword.mockResolvedValue(true);
  mockVerifyDummy.mockResolvedValue(false);
});

describe('login — uniform failure', () => {
  it('rejects an unknown address with the same 401 as a wrong password', async () => {
    mockFindUnique.mockResolvedValue(null);

    const error = await login('nobody@example.com', 'whatever').catch((e) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect(error.status).toBe(401);
    expect(error.code).toBe('Invalid credentials');
  });

  it('rejects a wrong password with the same 401', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);
    mockVerifyPassword.mockResolvedValue(false);

    const error = await login('patient@example.com', 'wrong').catch((e) => e);

    expect(error.status).toBe(401);
    expect(error.code).toBe('Invalid credentials');
  });

  it('rejects a disabled account with the same 401 as a wrong password', async () => {
    mockFindUnique.mockResolvedValue({ ...EXISTING_USER, isActive: false });
    mockVerifyPassword.mockResolvedValue(true);

    const error = await login('patient@example.com', 'correct').catch((e) => e);

    // Not 403: a 403 would tell the caller the account exists.
    expect(error.status).toBe(401);
    expect(error.code).toBe('Invalid credentials');
  });

  it('produces byte-identical errors for all three failure cases', async () => {
    const errors: HttpError[] = [];

    mockFindUnique.mockResolvedValue(null);
    errors.push(await login('nobody@example.com', 'x').catch((e) => e));

    mockFindUnique.mockResolvedValue(EXISTING_USER);
    mockVerifyPassword.mockResolvedValue(false);
    errors.push(await login('patient@example.com', 'x').catch((e) => e));

    mockFindUnique.mockResolvedValue({ ...EXISTING_USER, isActive: false });
    mockVerifyPassword.mockResolvedValue(true);
    errors.push(await login('patient@example.com', 'x').catch((e) => e));

    expect(errors[0].status).toBe(errors[1].status);
    expect(errors[1].status).toBe(errors[2].status);
    expect(errors[0].code).toBe(errors[1].code);
    expect(errors[1].code).toBe(errors[2].code);
  });

  it('performs a bcrypt comparison on the unknown-address path', async () => {
    mockFindUnique.mockResolvedValue(null);

    await login('nobody@example.com', 'whatever').catch(() => {});

    // The dummy comparison is what equalises the response time.
    expect(mockVerifyDummy).toHaveBeenCalledTimes(1);
  });

  it('does not perform the dummy comparison on the wrong-password path', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);
    mockVerifyPassword.mockResolvedValue(false);

    await login('patient@example.com', 'wrong').catch(() => {});

    expect(mockVerifyPassword).toHaveBeenCalledTimes(1);
    expect(mockVerifyDummy).not.toHaveBeenCalled();
  });

  it('succeeds for an active account with the right password', async () => {
    mockFindUnique.mockResolvedValue(EXISTING_USER);
    mockVerifyPassword.mockResolvedValue(true);

    const result = await login('patient@example.com', 'correct');

    expect(result.user.id).toBe('u1');
    expect(result.accessToken).toEqual(expect.any(String));
  });
});
