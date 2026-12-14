import { AuthTokenPurpose } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { hashPassword } from '@/lib/auth/password';
import { consumeAuthToken } from '@/lib/auth/auth-tokens';
import { isPasswordStrong } from '@/lib/auth/validate-password';
import { HttpError } from '@/lib/api/http-error';
import { writeAuditInTransaction } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { issuePasswordResetFor } from '@/lib/notifications/issue';
import { logError } from '@/lib/log';

/**
 * Password reset.
 *
 * **The request path must not reveal whether the address is registered.**
 * The endpoint answers the same thing for every address. The only difference
 * is behind the scenes: a known address gets a reset link, an unknown one
 * does not.
 *
 * A reset request is a classic account-enumeration vector, and this clinic
 * stores real patients' addresses. The response therefore carries no
 * information about the address at all.
 *
 * The **completion** path is different, and necessarily so: the caller
 * presents a valid token, so they already know the account. There the
 * response is honest.
 */

/**
 * Starts a password reset.
 *
 * Returns `true` when a reset link was issued, `false` when the address is
 * not registered. The caller must **not** distinguish the two in the
 * response.
 */
export async function requestPasswordReset(email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, locale: true, isActive: true },
  });

  if (!user || !user.isActive) {
    // The address is unknown or the account is disabled. Do not issue a
    // link, and do not say so.
    return false;
  }

  try {
    await issuePasswordResetFor({
      userId: user.id,
      patientName: user.name,
      locale: user.locale,
    });
    return true;
  } catch (e) {
    // The request is still "accepted" from the caller's point of view. A
    // mail server being down must not become a different HTTP status, or it
    // becomes an enumeration channel in the other direction.
    logError({
      route: 'auth/forgot-password',
      method: 'POST',
      requestId: 'password-reset-request',
      errorName: 'PasswordResetIssueFailed',
      code: 'PASSWORD_RESET',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return false;
  }
}

/**
 * Completes a password reset.
 *
 * The token is consumed atomically, so a token can be used exactly once even
 * if the request is replayed concurrently.
 */
export async function completePasswordReset(
  rawToken: string,
  newPassword: string,
  confirmPassword: string,
  ipAddress: string | null = null
): Promise<void> {
  if (newPassword !== confirmPassword) {
    throw new HttpError(400, 'miss-match');
  }

  if (!isPasswordStrong(newPassword)) {
    throw new HttpError(400, 'weak-password');
  }

  const token = await consumeAuthToken(rawToken, AuthTokenPurpose.PASSWORD_RESET);
  if (!token) {
    // Expired, already used, or never existed. All three are the same
    // answer, so a token cannot be probed for validity.
    throw new HttpError(400, 'invalid-token');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: token.userId },
      data: { passwordHash },
    });

    // Every existing session is invalidated: a reset means the previous
    // password is no longer trustworthy, so whoever had a session with the
    // old password must lose it.
    await tx.userSession.deleteMany({ where: { userId: token.userId } });

    // **Class A (atomic).** A password change with no record is the worst
    // audit failure in the system, so the row is written in the same
    // transaction as the change itself.
    await writeAuditInTransaction(tx, {
      userId: token.userId,
      action: AUDIT_ACTIONS.AUTH_PASSWORD_RESET_COMPLETED,
      entityType: 'User',
      entityId: token.userId,
      // No password, no token, no address — only the fact that it happened.
      metadata: { sessionsRevoked: true },
      ipAddress,
    });
  });
}
