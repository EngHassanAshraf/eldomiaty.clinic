import { NextRequest, NextResponse } from 'next/server';
import { register } from '@/lib/auth/auth';
import { getSystemSetting, parseAllowRegistrations } from '@/lib/settings/system-settings';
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

const REGISTER_IP_LIMIT = 5;
const REGISTER_IP_WINDOW_SECONDS = 60 * 60;
const REGISTER_EMAIL_LIMIT = 3;
const REGISTER_EMAIL_WINDOW_SECONDS = 60 * 60;

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    const allow = parseAllowRegistrations(await getSystemSetting('allow_registrations'));
    if (!allow) {
      return NextResponse.json({ error: 'التسجيل غير متاح حالياً' }, { status: 403 });
    }

    const { name, email, phone, password, confirmPassword, locale } = await req.json();
    if (
      !email ||
      !password ||
      !phone ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof phone !== 'string'
    ) {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    // The email bucket is checked ALWAYS, before any existence lookup, so the
    // response never reveals whether an address is registered.
    const buckets = buildBuckets(
      req,
      [{ scope: 'register:email', identifier: email, limit: REGISTER_EMAIL_LIMIT, windowSeconds: REGISTER_EMAIL_WINDOW_SECONDS }],
      'register:ip',
      REGISTER_IP_LIMIT,
      REGISTER_IP_WINDOW_SECONDS
    );

    const outcome = await applyRateLimit(req, buckets, '/api/auth/register');
    if (outcome.kind === 'throttled') {
      return throttledResponse(outcome.retryAfterSeconds, requestId);
    }
    if (outcome.kind === 'unavailable') {
      return rateLimitUnavailableResponse(outcome.requestId);
    }

    const result = await register(
      typeof name === 'string' ? name : '',
      email,
      phone,
      password,
      confirmPassword,
      typeof locale === 'string' ? locale : undefined
    );

    // The audit records the true reason — whether the account was created —
    // so clinic staff can still investigate. The response does not.
    await writeAudit(
      {
        userId: result.userId,
        action: AUDIT_ACTIONS.AUTH_REGISTERED,
        entityType: 'User',
        entityId: result.userId,
        metadata: { created: result.created === true },
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    // **No auth cookies.** A registration response never authenticates the
    // caller: setting cookies for an existing user would hand an
    // unauthenticated caller who knows a registered email a valid session.
    // The response is byte-identical for a new and an existing address.
    return NextResponse.json({ status: 'accepted' }, { status: 202 });
  } catch (e) {
    return handleRouteError(e, 'Registration failed', 400);
  }
}
