import { Role } from '@prisma/client';
import { NextRequest } from 'next/server';
import { verifyAccessToken, AccessTokenPayload } from './jwt';

function getToken(req: NextRequest): string | null {
  return (
    req.cookies.get('access_token')?.value ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    null
  );
}

export async function requireAuth(req: NextRequest): Promise<AccessTokenPayload> {
  const token = getToken(req);
  if (!token) throw new Error('Unauthorized');
  return verifyAccessToken(token);
}

export async function requireAdmin(req: NextRequest): Promise<AccessTokenPayload> {
  const user = await requireAuth(req);
  if (user.role !== Role.ADMIN) throw new Error('Forbidden');
  return user;
}

/**
 * The client IP, or `null` when it cannot be trusted.
 *
 * Header priority, first non-empty wins:
 *   `x-vercel-forwarded-for` → `x-forwarded-for` (first entry) → `x-real-ip`
 *
 * A `null` result means the IP is **untrusted**, and the caller must skip the
 * IP bucket while keeping the per-account bucket. The reasons are:
 *
 * - A forged `x-forwarded-for` must not be able to *reset* a victim's limit.
 * - An absent header must not collapse all traffic into one shared bucket,
 *   which would let one user lock out everyone.
 *
 * This function is the **single owner** of the client-IP rule. The rate
 * limiter (which needs it first) and the audit writer both import it from
 * here, so the two cannot drift on header priority or on the untrusted rule.
 */
export function getClientIp(req: NextRequest): string | null {
  const vercelForwarded = req.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded && vercelForwarded.trim()) {
    return vercelForwarded.trim();
  }

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = req.headers.get('x-real-ip');
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  return null;
}
