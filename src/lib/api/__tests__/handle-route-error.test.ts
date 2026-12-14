import { describe, expect, it } from 'vitest';
import { handleRouteError } from '../handle-route-error';
import { HttpError } from '../http-error';

async function body(res: Response): Promise<unknown> {
  return res.json();
}

describe('handleRouteError', () => {
  it('maps HttpError to its code and status', async () => {
    const res = handleRouteError(new HttpError(400, 'exist'), 'fallback');
    expect(res.status).toBe(400);
    expect(await body(res)).toEqual({ error: 'exist', requestId: expect.any(String) });
  });

  it('returns 401 for Unauthorized', async () => {
    const res = handleRouteError(new Error('Unauthorized'), 'fallback');
    expect(res.status).toBe(401);
    expect(await body(res)).toEqual({ error: 'Unauthorized', requestId: expect.any(String) });
  });

  it('returns 403 for Forbidden', async () => {
    const res = handleRouteError(new Error('Forbidden'), 'fallback');
    expect(res.status).toBe(403);
    expect(await body(res)).toEqual({ error: 'Forbidden', requestId: expect.any(String) });
  });

  it('maps Prisma P2002 to 409 conflict', async () => {
    const res = handleRouteError(
      Object.assign(new Error('Unique constraint'), { code: 'P2002', meta: { target: ['email'] } }),
      'fallback'
    );
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'conflict', requestId: expect.any(String) });
  });

  it('maps Prisma P2025 to 404 not-found', async () => {
    const res = handleRouteError(
      Object.assign(new Error('Record not found'), { code: 'P2025' }),
      'fallback'
    );
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: 'not-found', requestId: expect.any(String) });
  });

  it('returns the fallback for a generic error and never leaks e.message', async () => {
    const internal = 'SQL: SELECT * FROM users WHERE secret=1';
    const res = handleRouteError(new Error(internal), 'Something went wrong');
    expect(res.status).toBe(500);
    const parsed = await body(res);
    expect(parsed).toEqual({ error: 'Something went wrong', requestId: expect.any(String) });
    expect(JSON.stringify(parsed)).not.toContain(internal);
  });
});
