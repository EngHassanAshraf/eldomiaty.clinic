import { describe, expect, it, vi, beforeEach } from 'vitest';

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: { systemSetting: { findUnique: mockFindUnique } },
}));

import { parseSiteSettings } from '../system-settings';
import { CLINIC } from '../../data';

beforeEach(() => {
  mockFindUnique.mockReset();
});

function mockSettings(values: Record<string, unknown>) {
  mockFindUnique.mockImplementation(({ where }: { where: { key: string } }) =>
    Promise.resolve({ value: values[where.key] ?? null })
  );
}

describe('parseSiteSettings', () => {
  it('parses legacy boolean maintenance_mode', async () => {
    mockSettings({
      allow_registrations: true,
      maintenance_mode: false,
      clinic_name: 'Clinic',
      whatsapp_number: '+123',
    });

    const s = await parseSiteSettings();
    expect(s.registrationEnabled).toBe(true);
    expect(s.maintenanceMode).toEqual({ enabled: false });
    expect(s.clinicName).toBe('Clinic');
    expect(s.whatsappNumber).toBe('+123');
  });

  it('parses object form maintenance_mode', async () => {
    mockSettings({ maintenance_mode: { enabled: true, message: 'closed' } });

    const s = await parseSiteSettings();
    expect(s.maintenanceMode).toEqual({ enabled: true, message: 'closed' });
  });

  it('defaults when rows are missing', async () => {
    mockSettings({});

    const s = await parseSiteSettings();
    expect(s.registrationEnabled).toBe(true);
    expect(s.maintenanceMode).toEqual({ enabled: false });
    expect(s.clinicName).toBe(CLINIC.name);
    expect(s.whatsappNumber).toBe(CLINIC.whatsapp);
  });

  it('treats blank clinic name as default', async () => {
    mockSettings({ clinic_name: '   ' });

    const s = await parseSiteSettings();
    expect(s.clinicName).toBe(CLINIC.name);
  });
});
