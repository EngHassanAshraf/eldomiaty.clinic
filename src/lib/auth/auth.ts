import { Role, Locale } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { signAccessToken } from './jwt';
import { hashPassword, verifyPassword, verifyPasswordDummy } from './password';
import { generateRefreshToken, hashRefreshToken, refreshExpiresAt } from './tokens';
import { isPasswordStrong } from './validate-password';
import { HttpError } from '@/lib/api/http-error';
import { issueVerificationFor } from '@/lib/notifications/issue';
import { deliverEnqueuedBestEffort } from '@/lib/notifications/sender';
import { logError } from '@/lib/log';


export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** يوحّد الأرقام المصرية: +2010... و 2010... و 0010... → 010... */
export function normalizePhone(phone: string): string {
  let p = phone.trim().replace(/[\s\-()]/g, '');
  if (p.startsWith('+')) p = p.slice(1);
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('20') && p.length === 12) p = '0' + p.slice(2);
  return p;
}


export type AuthTokens = { accessToken: string; refreshToken: string };

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  role: Role;
  locale:Locale;
  isPaid: boolean;
  isActive: boolean;
};

export type IssueResult = AuthTokens & {
  user: AuthUser;
};

type SessionMeta = { deviceInfo?: string; ipAddress?: string };

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

function toAuthUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  role: Role;
  locale: Locale
  isPaid: boolean;
  isActive: boolean;
}): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    role: user.role,
    locale: user.locale,
    isPaid: user.isPaid,
    isActive: user.isActive,
  };
}

async function issueTokens(user: AuthUser, meta?: SessionMeta): Promise<IssueResult> {
  const refreshToken = generateRefreshToken();
  await prisma.userSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt: refreshExpiresAt(),
      deviceInfo: meta?.deviceInfo,
      ipAddress: meta?.ipAddress,
    },
  });
  const accessToken = await signAccessToken(user);
  return { accessToken, refreshToken, user };
}

type RotateResult = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

/**
 * Core of token rotation: validates the incoming refresh token, deletes the
 * old session, issues a new one, and signs a fresh access token.
 * Returns new tokens together with the full user record so callers that need
 * the user (refreshAndGetUser) don't require a second DB query.
 */
async function rotateSession(refreshToken: string, meta?: SessionMeta): Promise<RotateResult> {
  const session = await prisma.userSession.findUnique({
    where: { refreshTokenHash: hashRefreshToken(refreshToken) },
    include: { user: true },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) await prisma.userSession.delete({ where: { id: session.id } });
    throw new HttpError(401, 'Invalid refresh token');
  }

  const { user } = session;
  if (!user.isActive) {
    throw new HttpError(403, 'account-disabled');
  }
  await prisma.userSession.delete({ where: { id: session.id } });

  const newRefreshToken = generateRefreshToken();
  await prisma.userSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashRefreshToken(newRefreshToken),
      expiresAt: refreshExpiresAt(),
      deviceInfo: meta?.deviceInfo ?? session.deviceInfo,
      ipAddress: meta?.ipAddress ?? session.ipAddress,
      lastActivityAt: new Date(),
    },
  });

  const accessToken = await signAccessToken(user);
  return {
    accessToken,
    refreshToken: newRefreshToken,
    user: toAuthUser(user),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export type RegisterResult = {
  /** True when a new account was created; false for a repeat registration. */
  created: boolean;
  userId: string;
};

/**
 * Registers an account, or re-issues a verification link for one that already
 * exists.
 *
 * **The response must not reveal whether the address is registered.** Both
 * branches succeed; the difference is *only* in what happens behind the
 * scenes:
 *
 * - A **new** address creates the account (`emailVerified: false`) and issues
 *   a verification link.
 * - An **existing** address issues a **fresh** verification link to the
 *   account's registered address, invalidating the previous one. It changes
 *   **nothing** about the account — not the password, not `isActive`, not
 *   `isPaid`, not `emailVerified`.
 *
 * The `exist` error code no longer exists on this path.
 *
 * Neither branch authenticates the caller. A registration response never
 * sets auth cookies: doing so would hand an unauthenticated caller who knows
 * a registered email a valid session for that account.
 *
 * The input validation below is **shape-only** (password match, phone
 * length, password strength). It does not depend on whether the account
 * exists, so a 400 carries no existence information — a malformed request was
 * never going to create an account either way.
 */
export async function register(
  name: string,
  email: string,
  phone: string,
  password: string,
  confirmPassword: string,
  locale?: string,
  /**
   * The session metadata.
   *
   * Unused on this path: a registration no longer issues a session (see
   * A7 — a registration response must never set auth cookies), so there is
   * no session to attach the metadata to. The parameter is kept so a future
   * caller does not have to change the signature.
   */
  _meta?: SessionMeta
): Promise<RegisterResult> {
  const passwordMissmatch = password === confirmPassword;
  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = normalizeEmail(email);

  // Shape-only validation. Identical for a new and an existing address.
  if (!passwordMissmatch) throw new HttpError(400, 'miss-match');
  if (!normalizedPhone || normalizedPhone.length < 8 || normalizedPhone.length > 20) {
    throw new HttpError(400, 'invalid-phone');
  }
  if (!isPasswordStrong(password)) {
    throw new HttpError(400, 'weak-password');
  }

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    // Re-issue a verification link for the existing account. Nothing about
    // the account itself is modified.
    await issueVerificationFor({
      userId: existing.id,
      patientName: existing.name,
      locale: existing.locale ?? locale,
    });
    return { created: false, userId: existing.id };
  }
  
  const phoneTaken = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
  if (phoneTaken) throw new HttpError(409, 'phone-exists');
  
  const passwordHash = await hashPassword(password);
  let verificationOutboxId: string | null = null;
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        emailVerified: false,
        phoneVerified: false,
        passwordHash,
        role: Role.USER,
        locale: locale === 'en' ? 'en' : 'ar',
      },
    });

    // The verification issuance is **best-effort**: a patient who has just
    // registered must not be locked out because the mail could not be queued.
    // It is inside the transaction so that a *successful* issuance commits
    // with the account, but a failure is caught and logged rather than
    // aborting the registration.
    try {
      const issued = await issueVerificationFor({
        userId: created.id,
        patientName: created.name,
        locale: created.locale,
        client: tx,
      });
      verificationOutboxId = issued.outboxId;
    } catch (e) {
      logError({
        route: 'auth/register',
        method: 'POST',
        requestId: 'register-verification',
        errorName: 'VerificationIssueFailed',
        code: 'EMAIL_VERIFICATION',
        stack: e instanceof Error ? e.stack : undefined,
      });
    }

    return created;
  });

  // The enqueue committed with the account; send now (best-effort).
  await deliverEnqueuedBestEffort(verificationOutboxId);

  return { created: true, userId: user.id };
}

export async function login(
  email: string,
  password: string,
  meta?: SessionMeta
): Promise<IssueResult> {

  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });

  if (!user) {
    // The account does not exist. Perform the same bcrypt work as the
    // wrong-password path so the response time does not reveal whether the
    // address is registered. Without this, the missing-user path short-
    // circuits and answers measurably faster — an account-existence oracle.
    await verifyPasswordDummy(password);
    throw new HttpError(401, 'Invalid credentials');
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches || !user.isActive) {
    // A wrong password and a disabled account are **byte-identical** to the
    // caller. The true reason still reaches staff — through the audit log
    // (B7), not through the response.
    throw new HttpError(401, 'Invalid credentials');
  }

  return issueTokens(toAuthUser(user), meta);
}

export async function refresh(
  refreshToken: string,
  meta?: SessionMeta
): Promise<AuthTokens> {
  const { accessToken, refreshToken: newRefreshToken } = await rotateSession(refreshToken, meta);
  return { accessToken, refreshToken: newRefreshToken };
}

export type RefreshWithUserResult = AuthTokens & {
  user: AuthUser;
};

/**
 * Rotates the refresh token and returns the new tokens together with the user
 * record — all in a single DB roundtrip sequence. This avoids a second HTTP
 * call to /api/auth/me that would otherwise be needed on the client.
 */
export async function refreshAndGetUser(
  refreshToken: string,
  meta?: SessionMeta
): Promise<RefreshWithUserResult> {
  return rotateSession(refreshToken, meta);
}

export async function logout(refreshToken: string): Promise<void> {
  const hash = hashRefreshToken(refreshToken);
  await prisma.userSession.deleteMany({ where: { refreshTokenHash: hash } });
}
