import { NextRequest, NextResponse } from 'next/server';
import { requestPasswordReset } from '@/lib/auth/password-reset';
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
import { normalizeEmail } from '@/lib/auth/auth';

/**
 * POST /api/auth/forgot-password
 *
 * **The response is identical for every address.** A registered address gets
 * a reset link; an unregistered one does not. The caller cannot tell which
 * happened, because the response carries no information about the address.
 *
 * That is the whole point of the endpoint: a password-reset request that
 * answers differently for a known and an unknown address is an
 * account-enumeration oracle, and this clinic stores real patients' email
 * addresses.
 */

const FORGOT_IP_LIMIT = 5;
const FORGOT_IP_WINDOW_SECONDS = 60 * 60;
const FORGOT_EMAIL_LIMIT = 3;
const FORGOT_EMAIL_WINDOW_SECONDS = 60 * 60;

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {

    const body = await req.json();
      if (!body.email || typeof body.email !== 'string') {
        return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
      }
    const email = normalizeEmail(body.email);

    const buckets = buildBuckets(
      req,
      [
        {
          scope: 'forgot:email',
          identifier: email,
          limit: FORGOT_EMAIL_LIMIT,
          windowSeconds: FORGOT_EMAIL_WINDOW_SECONDS,
        },
      ],
      'forgot:ip',
      FORGOT_IP_LIMIT,
      FORGOT_IP_WINDOW_SECONDS
    );

    const outcome = await applyRateLimit(req, buckets, '/api/auth/forgot-password');
    if (outcome.kind === 'throttled') {
      return throttledResponse(outcome.retryAfterSeconds, requestId);
    }
    if (outcome.kind === 'unavailable') {
      return rateLimitUnavailableResponse(outcome.requestId);
    }

    const issued = await requestPasswordReset(email);

    // The audit records whether a link was actually issued. The response
    // does not.
    await writeAudit(
      {
        action: AUDIT_ACTIONS.AUTH_PASSWORD_RESET_REQUESTED,
        entityType: 'User',
        // No address in the metadata — only the fact that a request happened.
        metadata: { issued },
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    // The same answer for every address.
    return NextResponse.json({ status: 'accepted' }, { status: 202 });
  } catch (e) {
    return handleRouteError(e, 'Request failed', 400);
  }
}
