import { NextRequest, NextResponse } from 'next/server';
import { login } from '@/lib/auth/auth';
import { setAuthCookies } from '@/lib/auth/cookies';
import { handleRouteError } from '@/lib/api/handle-route-error';
import {
  applyRateLimit,
  buildBuckets,
  rateLimitUnavailableResponse,
  throttledResponse,
} from '@/lib/auth/rate-limit-guard';
import { writeAudit } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';
import { HttpError } from '@/lib/api/http-error';

const LOGIN_IP_LIMIT = 20;
const LOGIN_IP_WINDOW_SECONDS = 15 * 60;
const LOGIN_EMAIL_LIMIT = 5;
const LOGIN_EMAIL_WINDOW_SECONDS = 15 * 60;

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    const { email, password } = await req.json();
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    // The limiter runs BEFORE the bcrypt comparison, so a throttled request
    // never pays for the expensive work.
    const buckets = buildBuckets(
      req,
      [{ scope: 'login:email', identifier: email, limit: LOGIN_EMAIL_LIMIT, windowSeconds: LOGIN_EMAIL_WINDOW_SECONDS }],
      'login:ip',
      LOGIN_IP_LIMIT,
      LOGIN_IP_WINDOW_SECONDS
    );

    const outcome = await applyRateLimit(req, buckets, '/api/auth/login');
    if (outcome.kind === 'throttled') {
      return throttledResponse(outcome.retryAfterSeconds, requestId);
    }
    if (outcome.kind === 'unavailable') {
      return rateLimitUnavailableResponse(outcome.requestId);
    }

    let tokens;
    try {
      tokens = await login(email, password);
    } catch (e) {
      // The failure reason is recorded in the audit log, where clinic staff
      // can see it. The response is uniform for every failure, so the audit
      // trail is the only place the distinction survives.
      await writeAudit(
        {
          action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
          entityType: 'User',
          metadata: { reason: e instanceof HttpError ? String(e.code) : 'error' },
          ipAddress: getClientIp(req),
        },
        { requestId }
      );
      throw e;
    }

    await writeAudit(
      {
        userId: tokens.user.id,
        action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCEEDED,
        entityType: 'User',
        entityId: tokens.user.id,
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    const res = NextResponse.json({
      userId: tokens.user.id,
      name: tokens.user.name,
      phone: tokens.user.phone,
      emailVerified: tokens.user.emailVerified,
      phoneVerified: tokens.user.phoneVerified,
      role: tokens.user.role,
      isPaid: tokens.user.isPaid,
      isActive: tokens.user.isActive,
    });
    return setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
  } catch (e) {
    return handleRouteError(e, 'Invalid credentials', 401);
  }
}
