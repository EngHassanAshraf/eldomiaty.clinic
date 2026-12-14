import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCreate, mockCount, mockFindMany, mockLogError } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockCount: vi.fn(),
  mockFindMany: vi.fn(),
  mockLogError: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    medicalFileAccessLog: { create: mockCreate, count: mockCount, findMany: mockFindMany },
  },
}));

vi.mock('@/lib/log', () => ({
  logError: mockLogError,
}));

import { countFileAccess, listRecentFileAccess, recordFileAccess } from '../access-log';

beforeEach(() => {
  mockCreate.mockReset();
  mockCount.mockReset();
  mockFindMany.mockReset();
  mockLogError.mockReset();
  mockCreate.mockResolvedValue({ id: 'access-1' });
});

describe('recordFileAccess', () => {
  it('writes a row with the user and the file', async () => {
    const written = await recordFileAccess('user-1', 'file-1', 'full-access');

    expect(written).toBe(true);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const data = mockCreate.mock.calls[0][0].data;
    expect(data.userId).toBe('user-1');
    expect(data.fileId).toBe('file-1');
  });

  it('stores no IP address, user agent or other personal data', async () => {
    await recordFileAccess('user-1', 'file-1', 'preview');

    const data = mockCreate.mock.calls[0][0].data;
    expect(Object.keys(data).sort()).toEqual(['fileId', 'userId']);
  });

  it('does not throw when the write fails', async () => {
    mockCreate.mockRejectedValue(new Error('db down'));

    // A patient reading their own file must not be blocked by a log failure.
    const written = await recordFileAccess('user-1', 'file-1', 'full-access');

    expect(written).toBe(false);
  });

  it('logs a failure with a stable marker', async () => {
    mockCreate.mockRejectedValue(new Error('db down'));

    await recordFileAccess('user-1', 'file-1', 'full-access');

    expect(mockLogError).toHaveBeenCalledTimes(1);
    expect(mockLogError.mock.calls[0][0].errorName).toBe('AccessLogWriteFailed');
  });

  it('does not log when the write succeeds', async () => {
    await recordFileAccess('user-1', 'file-1', 'full-access');

    expect(mockLogError).not.toHaveBeenCalled();
  });
});

describe('countFileAccess', () => {
  it('counts the accesses for a user and a file', async () => {
    mockCount.mockResolvedValue(3);

    expect(await countFileAccess('user-1', 'file-1')).toBe(3);
  });
});

describe('listRecentFileAccess', () => {
  it('clamps the limit to 1..200', async () => {
    mockFindMany.mockResolvedValue([]);

    await listRecentFileAccess(0);
    expect(mockFindMany.mock.calls[0][0].take).toBe(1);

    await listRecentFileAccess(9999);
    expect(mockFindMany.mock.calls[1][0].take).toBe(200);
  });

  it('orders newest first', async () => {
    mockFindMany.mockResolvedValue([]);

    await listRecentFileAccess(50);

    expect(mockFindMany.mock.calls[0][0].orderBy).toEqual({ viewedAt: 'desc' });
  });
});
