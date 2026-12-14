import { NextRequest, NextResponse } from 'next/server';
import { AuthTokenPurpose } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { consumeAuthToken } from '@/lib/auth/auth-tokens';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { writeAuditInTransaction } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';

/**
 * POST /api/auth/verify-email
 *
 * Consumes the verification token and sets `emailVerified`.
 *
 * The token is consumed atomically, so it works exactly once. A second
 * attempt with the same token fails with the same `invalid-token` error as a
 * token that never existed — a token cannot be probed for validity.
 */
export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    const { token } = await req.json();
    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    const consumed = await consumeAuthToken(token, AuthTokenPurpose.EMAIL_VERIFICATION);
    if (!consumed) {
      return NextResponse.json({ error: 'invalid-token', requestId }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: consumed.userId },
        data: { emailVerified: true },
      });

      await writeAuditInTransaction(tx, {
        userId: consumed.userId,
        action: AUDIT_ACTIONS.AUTH_EMAIL_VERIFIED,
        entityType: 'User',
        entityId: consumed.userId,
        metadata: { emailVerified: true },
        ipAddress: getClientIp(req),
      });
    });

    return NextResponse.json({ status: 'verified' });
  } catch (e) {
    return handleRouteError(e, 'Verification failed', 400);
  }
}
