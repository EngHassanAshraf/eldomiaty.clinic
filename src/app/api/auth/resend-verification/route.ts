import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAuth } from '@/lib/auth/request';
import { issueVerificationBestEffort } from '@/lib/notifications/issue';
import { handleRouteError } from '@/lib/api/handle-route-error';
import {
  applyRateLimit,
  buildBuckets,
  rateLimitUnavailableResponse,
  throttledResponse,
} from '@/lib/auth/rate-limit-guard';

/**
 * POST /api/auth/resend-verification
 *
 * Issues a fresh verification link to the **authenticated** user's own
 * address. The identifier is the user id, taken from the access token — never
 * from the request body — so a caller cannot ask for a link to be sent to
 * somebody else's address.
 *
 * The response is the same whether or not a mail was actually queued, so a
 * caller cannot use it to probe the mail server.
 */

const RESEND_LIMIT = 3;
const RESEND_WINDOW_SECONDS = 60 * 60;

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    const token = await requireAuth(req);

    const buckets = buildBuckets(
      req,
      [
        {
          scope: 'resend:user',
          identifier: token.userId,
          limit: RESEND_LIMIT,
          windowSeconds: RESEND_WINDOW_SECONDS,
        },
      ],
      'verify:ip',
      RESEND_LIMIT,
      RESEND_WINDOW_SECONDS
    );

    const outcome = await applyRateLimit(req, buckets, '/api/auth/resend-verification');
    if (outcome.kind === 'throttled') {
      return throttledResponse(outcome.retryAfterSeconds, requestId);
    }
    if (outcome.kind === 'unavailable') {
      return rateLimitUnavailableResponse(outcome.requestId);
    }

    const user = await prisma.user.findUnique({
      where: { id: token.userId },
      select: { id: true, name: true, locale: true, emailVerified: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Unauthorized', requestId }, { status: 401 });
    }

    // An already-verified address does not need another link. The response
    // is the same as for an unverified one, so the endpoint cannot be used
    // to learn the verification state.
    if (!user.emailVerified) {
      await issueVerificationBestEffort({
        userId: user.id,
        patientName: user.name,
        locale: user.locale,
      });
    }

    return NextResponse.json({ status: 'accepted' }, { status: 202 });
  } catch (e) {
    return handleRouteError(e, 'Request failed', 400);
  }
}
