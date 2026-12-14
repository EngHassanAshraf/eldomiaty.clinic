import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockRunWorkerPass } = vi.hoisted(() => ({
  mockRunWorkerPass: vi.fn(),
}));

vi.mock('@/lib/notifications/worker', () => ({
  runWorkerPass: mockRunWorkerPass,
  DEFAULT_BATCH_SIZE: 20,
}));

import { GET, POST } from '@/app/api/cron/notifications/route';

const SECRET = 'cron-secret-value-that-is-long-enough';

function cronRequest(authorization?: string): NextRequest {
  return new NextRequest('http://localhost/api/cron/notifications', {
    method: 'POST',
    headers: authorization ? { authorization } : {},
  });
}

beforeEach(() => {
  mockRunWorkerPass.mockReset();
  process.env.CRON_SECRET = SECRET;
  mockRunWorkerPass.mockResolvedValue({
    claimed: 0,
    sent: 0,
    failed: 0,
    released: 0,
    reclaimed: 0,
    purgedTokens: 0,
  });
});

describe('POST /api/cron/notifications', () => {
  it('rejects a request with no authorization header', async () => {
    const res = await POST(cronRequest());

    expect(res.status).toBe(401);
    expect(mockRunWorkerPass).not.toHaveBeenCalled();
  });

  it('rejects a wrong secret', async () => {
    const res = await POST(cronRequest('Bearer wrong-secret'));

    expect(res.status).toBe(401);
    expect(mockRunWorkerPass).not.toHaveBeenCalled();
  });

  it('rejects a secret of the wrong length', async () => {
    const res = await POST(cronRequest('Bearer short'));

    expect(res.status).toBe(401);
    expect(mockRunWorkerPass).not.toHaveBeenCalled();
  });

  it('rejects a non-Bearer scheme', async () => {
    const res = await POST(cronRequest(`Basic ${SECRET}`));

    expect(res.status).toBe(401);
  });

  it('accepts the correct secret', async () => {
    const res = await POST(cronRequest(`Bearer ${SECRET}`));

    expect(res.status).toBe(200);
    expect(mockRunWorkerPass).toHaveBeenCalledTimes(1);
  });

  it('rejects every request when CRON_SECRET is not configured', async () => {
    delete process.env.CRON_SECRET;

    const res = await POST(cronRequest(`Bearer ${SECRET}`));

    expect(res.status).toBe(401);
    expect(mockRunWorkerPass).not.toHaveBeenCalled();
  });

  it('returns 500 when the worker throws', async () => {
    mockRunWorkerPass.mockRejectedValue(new Error('db down'));

    const res = await POST(cronRequest(`Bearer ${SECRET}`));

    expect(res.status).toBe(500);
  });

  it('also answers GET, which is what Vercel Cron sends', async () => {
    const req = new NextRequest('http://localhost/api/cron/notifications', {
      method: 'GET',
      headers: { authorization: `Bearer ${SECRET}` },
    });

    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(mockRunWorkerPass).toHaveBeenCalledTimes(1);
  });
});
