import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockFindUnique, mockUserCreate, mockRegister, mockCheckRateLimit, mockAuditCreate, mockTransaction } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockUserCreate: vi.fn(),
    mockRegister: vi.fn(),
    mockCheckRateLimit: vi.fn(),
    mockAuditCreate: vi.fn(),
    mockTransaction: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    systemSetting: { findUnique: mockFindUnique },
    user: { create: mockUserCreate },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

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

import { POST } from '@/app/api/auth/register/route';

function registrationRequest(): NextRequest {
  return new NextRequest('http://localhost/api/auth/register', {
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
}

beforeEach(() => {
  mockFindUnique.mockReset();
  mockUserCreate.mockReset();
  mockRegister.mockReset();
  mockCheckRateLimit.mockReset();
  mockAuditCreate.mockReset();
  mockTransaction.mockReset();
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockRegister.mockResolvedValue({ created: true, userId: 'user-1' });
});

describe('POST /api/auth/register — registration setting enforcement', () => {
  it('registers when allow_registrations is true', async () => {
    mockFindUnique.mockResolvedValue({ value: true });

    const res = await POST(registrationRequest());

    expect(res.status).toBe(202);
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it('returns 403 and creates no user when allow_registrations is false', async () => {
    mockFindUnique.mockResolvedValue({ value: false });

    const res = await POST(registrationRequest());

    expect(res.status).toBe(403);
    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockUserCreate).not.toHaveBeenCalled();
  });

  it('defaults to allowing registration when the setting row is missing', async () => {
    mockFindUnique.mockResolvedValue(null);

    const res = await POST(registrationRequest());

    expect(res.status).toBe(202);
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });
});
