import { NextRequest, NextResponse } from 'next/server';
import { completePasswordReset } from '@/lib/auth/password-reset';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { getClientIp } from '@/lib/auth/request';

/**
 * POST /api/auth/reset-password
 *
 * The caller presents a valid token, so they already know the account — the
 * response here can be honest.
 *
 * The token is consumed atomically, so it works exactly once. A second
 * attempt with the same token fails with the same `invalid-token` error as a
 * token that never existed.
 */
export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    const { token, password, confirmPassword } = await req.json();
    if (!token || !password || typeof token !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    await completePasswordReset(
      token,
      password,
      typeof confirmPassword === 'string' ? confirmPassword : password,
      getClientIp(req)
    );

    return NextResponse.json({ status: 'reset' });
  } catch (e) {
    return handleRouteError(e, 'Reset failed', 400);
  }
}
