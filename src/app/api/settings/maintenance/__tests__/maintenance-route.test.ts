import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { systemSetting: { findUnique: mockFindUnique } },
}));

import { GET } from '@/app/api/settings/maintenance/route';
import { clearSystemSettingsCache } from '@/lib/settings/system-settings';

beforeEach(() => {
  mockFindUnique.mockReset();
  clearSystemSettingsCache();
});

describe('GET /api/settings/maintenance', () => {
  it('returns the flag and clinic name when the read succeeds', async () => {
    mockFindUnique.mockImplementation(({ where }: { where: { key: string } }) => {
      if (where.key === 'maintenance_mode') return Promise.resolve({ value: { enabled: true } });
      if (where.key === 'clinic_name') return Promise.resolve({ value: 'Clinic' });
      return Promise.resolve(null);
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.enabled).toBe(true);
    expect(body.clinicName).toBe('Clinic');
  });

  it('returns 200 with a generic payload when the database read throws', async () => {
    mockFindUnique.mockRejectedValue(new Error('db down'));

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.enabled).toBe(true);
    expect(typeof body.message).toBe('string');
    expect(body.message.length).toBeGreaterThan(0);
  });
});
