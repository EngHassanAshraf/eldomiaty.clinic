import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, classifyRateLimitError } from '@/lib/auth/rate-limit';
import { getClientIp } from '@/lib/auth/request';
import { logError } from '@/lib/log';

/**
 * Route-level rate limiting.
 *
 * The buckets are checked **before** the expensive work, so a throttled
 * request never reaches a bcrypt comparison. The per-account bucket is always
 * checked; the IP bucket is skipped when the client IP cannot be trusted.
 *
 * Two failure modes are distinguished, and they must not share a status code
 * because they call for completely different responses:
 *
 * - **Throttled (429)** — a client-side policy outcome. The client waits and
 *   retries.
 * - **Unavailable (503)** — a server-side misconfiguration (the RPC is
 *   missing or misconfigured). The operator must look at it.
 *
 * A database outage is neither: the protected operation needs the same
 * database, so refusing it adds no security gain. That case fails **open**.
 */

export interface RateLimitBucketSpec {
  scope: Parameters<typeof checkRateLimit>[0]['scope'];
  identifier: string;
  limit: number;
  windowSeconds: number;
}

/** A per-account bucket: the scope is part of the spec, unlike the IP one. */
export type AccountBucketSpec = RateLimitBucketSpec;

export type RateLimitOutcome =
  | { kind: 'allow' }
  | { kind: 'throttled'; retryAfterSeconds: number }
  | { kind: 'unavailable'; requestId: string };

/**
 * Builds the bucket list for a request: the IP bucket (when the IP is
 * trusted) plus the per-account buckets.
 */
export function buildBuckets(
  req: NextRequest,
  accountBuckets: AccountBucketSpec[],
  ipScope: Parameters<typeof checkRateLimit>[0]['scope'],
  ipLimit: number,
  ipWindowSeconds: number
): RateLimitBucketSpec[] {
  const buckets: RateLimitBucketSpec[] = [];

  const ip = getClientIp(req);
  if (ip) {
    buckets.push({ scope: ipScope, identifier: ip, limit: ipLimit, windowSeconds: ipWindowSeconds });
  }

  for (const bucket of accountBuckets) {
    buckets.push({ ...bucket });
  }

  return buckets;
}

/**
 * Applies the buckets in order and reports the first refusal.
 */
export async function applyRateLimit(
  req: NextRequest,
  buckets: RateLimitBucketSpec[],
  route: string
): Promise<RateLimitOutcome> {
  for (const bucket of buckets) {
    try {
      const result = await checkRateLimit(bucket);
      if (!result.allowed) {
        return {
          kind: 'throttled',
          retryAfterSeconds: Math.max(result.retryAfterSeconds, 1),
        };
      }
    } catch (e) {
      const failure = classifyRateLimitError(e);
      const requestId = crypto.randomUUID();

      if (failure.kind === 'outage') {
        // The database is temporarily unavailable. The protected operation
        // needs the same database, so failing closed would add no security
        // gain — it would only convert a DB error into a 503.
        logError({
          route,
          method: 'POST',
          requestId,
          errorName: 'RateLimitOutage',
          code: failure.sqlstate,
          stack: e instanceof Error ? e.stack : undefined,
        });
        return { kind: 'allow' };
      }

      // A missing or misconfigured RPC is a deployment defect. The limiter is
      // silently absent, which is worse than no limiter because it is
      // believed to be there.
      logError({
        route,
        method: 'POST',
        requestId,
        errorName: 'RateLimitUnavailable',
        code: failure.sqlstate,
        stack: e instanceof Error ? e.stack : undefined,
      });
      return { kind: 'unavailable', requestId };
    }
  }

  return { kind: 'allow' };
}

/**
 * Builds the 429 response. The body never names the bucket that was hit.
 */
export function throttledResponse(retryAfterSeconds: number, requestId: string): NextResponse {
  return NextResponse.json(
    { error: 'rate-limited', requestId },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    }
  );
}

/**
 * Builds the 503 response. The body never discloses the SQLSTATE — it goes to
 * the server log only.
 */
export function rateLimitUnavailableResponse(requestId: string): NextResponse {
  return NextResponse.json(
    { error: 'Service temporarily unavailable', requestId },
    { status: 503 }
  );
}
