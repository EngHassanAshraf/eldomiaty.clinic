import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthTokenPurpose } from '@prisma/client';

const { mockCreate, mockFindFirst, mockUpdateMany, mockDeleteMany, mockTransaction } = vi.hoisted(
  () => ({
    mockCreate: vi.fn(),
    mockFindFirst: vi.fn(),
    mockUpdateMany: vi.fn(),
    mockDeleteMany: vi.fn(),
    mockTransaction: vi.fn(),
  })
);

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    authToken: {
      create: mockCreate,
      findFirst: mockFindFirst,
      updateMany: mockUpdateMany,
      deleteMany: mockDeleteMany,
    },
    $transaction: mockTransaction,
  },
}));

import {
  createAuthToken,
  consumeAuthToken,
  generateAuthToken,
  hashAuthToken,
  invalidateUnusedTokens,
  purgeExpiredAuthTokens,
  tokenTtlMinutes,
  tokensEqual,
} from '../auth-tokens';

const client = {
  authToken: {
    create: mockCreate,
    findFirst: mockFindFirst,
    updateMany: mockUpdateMany,
    deleteMany: mockDeleteMany,
  },
} as never;

beforeEach(() => {
  mockCreate.mockReset();
  mockFindFirst.mockReset();
  mockUpdateMany.mockReset();
  mockDeleteMany.mockReset();
  mockTransaction.mockReset();
  delete process.env.AUTH_TOKEN_TTL_MINUTES;
});

describe('generateAuthToken', () => {
  it('produces a 32-byte base64url token', () => {
    const token = generateAuthToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('produces a different token each time', () => {
    expect(generateAuthToken()).not.toBe(generateAuthToken());
  });
});

describe('hashAuthToken', () => {
  it('produces a 64-character hex digest', () => {
    expect(hashAuthToken('abc')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic', () => {
    expect(hashAuthToken('abc')).toBe(hashAuthToken('abc'));
  });
});

describe('tokenTtlMinutes', () => {
  it('defaults to 30 minutes', () => {
    expect(tokenTtlMinutes()).toBe(30);
  });

  it('honours an override', () => {
    process.env.AUTH_TOKEN_TTL_MINUTES = '45';
    expect(tokenTtlMinutes()).toBe(45);
  });

  it('falls back to the default for a malformed value', () => {
    process.env.AUTH_TOKEN_TTL_MINUTES = 'abc';
    expect(tokenTtlMinutes()).toBe(30);
  });
});

describe('createAuthToken', () => {
  it('returns the raw token once and stores only its hash', async () => {
    mockCreate.mockResolvedValue({ id: 'tok-1' });

    const created = await createAuthToken(
      'user-1',
      AuthTokenPurpose.PASSWORD_RESET,
      30,
      client
    );

    expect(created.rawToken).toEqual(expect.any(String));
    expect(created.id).toBe('tok-1');

    const data = mockCreate.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(hashAuthToken(created.rawToken));
    expect(data.tokenHash).not.toBe(created.rawToken);
    expect(JSON.stringify(data)).not.toContain(created.rawToken);
  });

  it('sets the expiry from the TTL', async () => {
    mockCreate.mockResolvedValue({ id: 'tok-1' });

    const before = Date.now();
    const created = await createAuthToken(
      'user-1',
      AuthTokenPurpose.EMAIL_VERIFICATION,
      30,
      client
    );

    expect(created.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 29 * 60_000);
    expect(created.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 31 * 60_000);
  });
});

describe('consumeAuthToken', () => {
  beforeEach(() => {
    mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        authToken: {
          findFirst: mockFindFirst,
          updateMany: mockUpdateMany,
        },
      })
    );
  });

  it('consumes a valid token', async () => {
    mockFindFirst.mockResolvedValue({
      id: 'tok-1',
      userId: 'user-1',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    mockUpdateMany.mockResolvedValue({ count: 1 });

    const result = await consumeAuthToken('raw', AuthTokenPurpose.PASSWORD_RESET);

    expect(result).toEqual({ id: 'tok-1', userId: 'user-1' });
  });

  it('rejects an unknown token', async () => {
    mockFindFirst.mockResolvedValue(null);

    expect(await consumeAuthToken('raw', AuthTokenPurpose.PASSWORD_RESET)).toBeNull();
  });

  it('rejects a token that was already consumed by someone else', async () => {
    mockFindFirst.mockResolvedValue({
      id: 'tok-1',
      userId: 'user-1',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    mockUpdateMany.mockResolvedValue({ count: 0 });

    expect(await consumeAuthToken('raw', AuthTokenPurpose.PASSWORD_RESET)).toBeNull();
  });

  it('looks the token up by hash, never by the raw value', async () => {
    mockFindFirst.mockResolvedValue(null);

    await consumeAuthToken('raw-token', AuthTokenPurpose.PASSWORD_RESET);

    const where = mockFindFirst.mock.calls[0][0].where;
    expect(where.tokenHash).toBe(hashAuthToken('raw-token'));
    expect(JSON.stringify(where)).not.toContain('"raw-token"');
  });

  it('requires the purpose to match', async () => {
    mockFindFirst.mockResolvedValue(null);

    await consumeAuthToken('raw', AuthTokenPurpose.PASSWORD_RESET);

    expect(mockFindFirst.mock.calls[0][0].where.purpose).toBe(
      AuthTokenPurpose.PASSWORD_RESET
    );
  });
});

describe('invalidateUnusedTokens', () => {
  it('marks every unused token of the purpose as used', async () => {
    mockUpdateMany.mockResolvedValue({ count: 2 });

    const count = await invalidateUnusedTokens(
      'user-1',
      AuthTokenPurpose.EMAIL_VERIFICATION,
      client
    );

    expect(count).toBe(2);
    const where = mockUpdateMany.mock.calls[0][0].where;
    expect(where.userId).toBe('user-1');
    expect(where.purpose).toBe(AuthTokenPurpose.EMAIL_VERIFICATION);
    expect(where.usedAt).toBeNull();
  });
});

describe('purgeExpiredAuthTokens', () => {
  it('deletes used and expired tokens', async () => {
    mockDeleteMany.mockResolvedValue({ count: 1 });

    const count = await purgeExpiredAuthTokens(client);

    expect(count).toBe(2);
    expect(mockDeleteMany).toHaveBeenCalledTimes(2);
  });
});

describe('tokensEqual', () => {
  it('is true for identical digests', () => {
    const digest = hashAuthToken('abc');
    expect(tokensEqual(digest, digest)).toBe(true);
  });

  it('is false for different digests', () => {
    expect(tokensEqual(hashAuthToken('abc'), hashAuthToken('abd'))).toBe(false);
  });

  it('is false for digests of different lengths', () => {
    expect(tokensEqual('abcd', 'abcdef')).toBe(false);
  });
});
