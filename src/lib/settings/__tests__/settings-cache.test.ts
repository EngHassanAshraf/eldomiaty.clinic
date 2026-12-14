import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { systemSetting: { findUnique: mockFindUnique } },
}));

import { clearSystemSettingsCache, getSystemSettingCached } from '../system-settings';

beforeEach(() => {
  mockFindUnique.mockReset();
  clearSystemSettingsCache();
  delete process.env.SYSTEM_SETTINGS_CACHE_TTL_MS;
});

describe('getSystemSettingCached', () => {
  it('reads the database once inside the TTL window', async () => {
    process.env.SYSTEM_SETTINGS_CACHE_TTL_MS = '30000';
    mockFindUnique.mockResolvedValue({ value: { enabled: true } });

    await getSystemSettingCached('maintenance_mode');
    await getSystemSettingCached('maintenance_mode');
    await getSystemSettingCached('maintenance_mode');

    expect(mockFindUnique).toHaveBeenCalledTimes(1);
  });

  it('collapses concurrent misses onto a single read', async () => {
    process.env.SYSTEM_SETTINGS_CACHE_TTL_MS = '30000';
    mockFindUnique.mockResolvedValue({ value: { enabled: true } });

    const results = await Promise.all(
      Array.from({ length: 20 }, () => getSystemSettingCached('maintenance_mode'))
    );

    expect(mockFindUnique).toHaveBeenCalledTimes(1);
    for (const result of results) {
      expect(result.readOk).toBe(true);
      expect(result.value).toEqual({ enabled: true });
    }
  });

  it('re-reads after the TTL expires', async () => {
    process.env.SYSTEM_SETTINGS_CACHE_TTL_MS = '0';
    mockFindUnique.mockResolvedValue({ value: { enabled: true } });

    await getSystemSettingCached('maintenance_mode');
    await getSystemSettingCached('maintenance_mode');

    expect(mockFindUnique).toHaveBeenCalledTimes(2);
  });

  it('preserves the last known value when a later read fails, and reports the failure', async () => {
    process.env.SYSTEM_SETTINGS_CACHE_TTL_MS = '0';
    mockFindUnique.mockResolvedValueOnce({ value: { enabled: true } });

    const first = await getSystemSettingCached('maintenance_mode');
    expect(first.readOk).toBe(true);
    expect(first.value).toEqual({ enabled: true });

    mockFindUnique.mockRejectedValueOnce(new Error('db down'));

    const second = await getSystemSettingCached('maintenance_mode');
    expect(second.readOk).toBe(false);
    expect(second.stale).toBe(true);
    expect(second.value).toEqual({ enabled: true });
    expect(second.error).toBeInstanceOf(Error);
  });

  it('reports a failure with no cached value when the very first read fails', async () => {
    mockFindUnique.mockRejectedValue(new Error('db down'));

    const result = await getSystemSettingCached('maintenance_mode');

    expect(result.readOk).toBe(false);
    expect(result.stale).toBe(false);
    expect(result.value).toBeNull();
  });
});
