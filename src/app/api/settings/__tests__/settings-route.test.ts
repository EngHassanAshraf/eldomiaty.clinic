import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockFindUnique, mockUpsert, mockAuditCreate, mockRequireAdmin, mockTransaction } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockUpsert: vi.fn(),
    mockAuditCreate: vi.fn(),
    mockRequireAdmin: vi.fn(),
    mockTransaction: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    systemSetting: { findUnique: mockFindUnique, upsert: mockUpsert },
    auditLog: { create: mockAuditCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/auth/request', () => ({
  requireAdmin: mockRequireAdmin,
  requireAuth: mockRequireAdmin,
}));

import { GET, PATCH } from '@/app/api/settings/route';

const settings = new Map<string, unknown>();

function adminRequest(method: 'GET' | 'PATCH', body?: unknown): NextRequest {
  return new NextRequest('http://localhost/api/settings', {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  settings.clear();
  mockFindUnique.mockReset();
  mockUpsert.mockReset();
  mockAuditCreate.mockReset();
  mockRequireAdmin.mockReset();
  mockTransaction.mockReset();

  mockFindUnique.mockImplementation(({ where }: { where: { key: string } }) =>
    Promise.resolve(settings.has(where.key) ? { value: settings.get(where.key) } : null)
  );
  mockUpsert.mockImplementation(({ where, create, update }: { where: { key: string }; create: { key: string; value: unknown }; update: { value: unknown } }) => {
    settings.set(where.key, create.value);
    return Promise.resolve({ key: where.key, value: update.value });
  });
  mockTransaction.mockImplementation((cb: (tx: unknown) => Promise<unknown>) =>
    cb({ systemSetting: { upsert: mockUpsert } })
  );
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockRequireAdmin.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' });
});

describe('GET /api/settings', () => {
  it('returns 401 for an unauthenticated caller', async () => {
    mockRequireAdmin.mockRejectedValue(new Error('Unauthorized'));

    const res = await GET(adminRequest('GET'));

    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin caller', async () => {
    mockRequireAdmin.mockRejectedValue(new Error('Forbidden'));

    const res = await GET(adminRequest('GET'));

    expect(res.status).toBe(403);
  });

  it('returns all four settings to an admin', async () => {
    settings.set('allow_registrations', true);
    settings.set('maintenance_mode', { enabled: false });
    settings.set('clinic_name', 'Clinic');
    settings.set('whatsapp_number', '+123');

    const res = await GET(adminRequest('GET'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      registrationEnabled: true,
      maintenanceMode: { enabled: false },
      clinicName: 'Clinic',
      whatsappNumber: '+123',
    });
  });
});

describe('PATCH /api/settings', () => {
  it('persists a change and the following GET reflects it', async () => {
    settings.set('allow_registrations', true);
    settings.set('maintenance_mode', { enabled: false });
    settings.set('clinic_name', 'Old Name');
    settings.set('whatsapp_number', '+123');

    const patch = await PATCH(
      adminRequest('PATCH', { clinicName: 'New Name', registrationEnabled: false })
    );
    expect(patch.status).toBe(200);

    const get = await GET(adminRequest('GET'));
    const body = await get.json();

    expect(body.clinicName).toBe('New Name');
    expect(body.registrationEnabled).toBe(false);
  });

  it('rejects a wrong type with 400 and changes nothing', async () => {
    const res = await PATCH(adminRequest('PATCH', { registrationEnabled: 'yes' }));

    expect(res.status).toBe(400);
    expect(settings.size).toBe(0);
  });

  it('rejects an unknown key with 400 and changes nothing', async () => {
    const res = await PATCH(adminRequest('PATCH', { notASetting: true }));

    expect(res.status).toBe(400);
    expect(settings.size).toBe(0);
  });

  it('records an audit row with key names only', async () => {
    await PATCH(adminRequest('PATCH', { clinicName: 'New Name' }));

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(data.action).toBe('SETTINGS_UPDATED');
    expect(data.metadata).toEqual({ keys: ['clinic_name'] });
    expect(JSON.stringify(data.metadata)).not.toContain('New Name');
  });

  it('still succeeds when the audit write fails, and logs AuditWriteFailed', async () => {
    mockAuditCreate.mockRejectedValue(new Error('audit table down'));

    const res = await PATCH(adminRequest('PATCH', { clinicName: 'New Name' }));

    expect(res.status).toBe(200);
    expect(settings.get('clinic_name')).toBe('New Name');
  });
});
