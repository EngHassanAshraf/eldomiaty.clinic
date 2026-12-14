import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma/client';
import { AuthTokenPurpose } from '@prisma/client';

/**
 * One-time tokens for password reset and email verification.
 *
 * The raw token is returned to the caller **exactly once**, at creation time,
 * and is never stored in plaintext anywhere. What is stored is the SHA-256
 * hash, which is the lookup key:
 *
 * - **Verification** hashes the token from the URL and looks it up by hash.
 *   The raw token is not needed at verification time — which is why hashing
 *   alone is sufficient *for verification* and insufficient *for delivery*.
 * - **Delivery** needs the raw token, because the outbox may retry the send
 *   hours later. That raw token lives **encrypted** inside the outbox row
 *   (see `src/lib/notifications/outbox.ts`).
 *
 * The invariant: *the raw one-time token exists in exactly two places at any
 * moment — in memory in the request that created it, and encrypted inside the
 * outbox row. It is never in plaintext in the database, never in a log line,
 * and never in a metadata JSON blob.*
 */

const DEFAULT_TTL_MINUTES = 30;

/**
 * The token TTL. It must be **longer than the first-attempt latency**: the
 * first send is inline in the request, so a patient who clicks "reset" gets
 * the mail in seconds, not at the next cron tick.
 */
export function tokenTtlMinutes(): number {
  const raw = process.env.AUTH_TOKEN_TTL_MINUTES;
  if (!raw) return DEFAULT_TTL_MINUTES;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TTL_MINUTES;
}

/**
 * Generates a raw token: 32 random bytes, base64url.
 */
export function generateAuthToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Hashes a raw token for storage and lookup.
 */
export function hashAuthToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export interface CreatedAuthToken {
  id: string;
  /** The raw token. Returned to the caller once and never stored in plaintext. */
  rawToken: string;
  expiresAt: Date;
}

export interface AuthTokenClient {
  authToken: {
    create(args: unknown): Promise<{ id: string }>;
    findFirst(args: unknown): Promise<{
      id: string;
      userId: string;
      expiresAt: Date;
      usedAt: Date | null;
    } | null>;
    updateMany(args: unknown): Promise<{ count: number }>;
    deleteMany(args: unknown): Promise<{ count: number }>;
  };
}

/**
 * Creates a token and returns the raw value once.
 *
 * The caller must put the raw token into the encrypted outbox payload; it must
 * not be logged.
 */
export async function createAuthToken(
  userId: string,
  purpose: AuthTokenPurpose,
  ttlMinutes: number = tokenTtlMinutes(),
  client: AuthTokenClient = prisma as unknown as AuthTokenClient
): Promise<CreatedAuthToken> {
  const rawToken = generateAuthToken();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
  const row = await client.authToken.create({
    data: {
      userId,
      tokenHash: hashAuthToken(rawToken),
      purpose,
      expiresAt,
    },
    select: { id: true },
  });

  return { id: row.id, rawToken, expiresAt };
}

/**
 * Consumes a token: it must exist, match the hash, be unexpired, be unused,
 * and match the purpose.
 *
 * The lookup and the mark-used are done in one transaction, so two concurrent
 * uses of the same token cannot both succeed.
 */
export async function consumeAuthToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ id: string; userId: string } | null> {
  const tokenHash = hashAuthToken(rawToken);

  return prisma.$transaction(async (tx) => {
    const row = await tx.authToken.findFirst({
      where: { tokenHash, purpose, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (!row) return null;

    const { count } = await tx.authToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (count === 0) return null;

    return { id: row.id, userId: row.userId };
  });
}

/**
 * Invalidates every unused token of a given purpose for a user, so only the
 * newest link works.
 *
 * Returns the number of rows invalidated.
 */
export async function invalidateUnusedTokens(
  userId: string,
  purpose: AuthTokenPurpose,
  client: AuthTokenClient = prisma as unknown as AuthTokenClient
): Promise<number> {
  const { count } = await client.authToken.updateMany({
    where: { userId, purpose, usedAt: null },
    data: { usedAt: new Date() },
  });
  return count;
}

/**
 * Deletes tokens that are no longer useful:
 *
 * - used tokens older than 24 h (retained briefly so "link already used" is
 *   diagnosable)
 * - expired tokens older than 24 h
 */
export async function purgeExpiredAuthTokens(
  client: AuthTokenClient = prisma as unknown as AuthTokenClient
): Promise<number> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const used = await client.authToken.deleteMany({
    where: { usedAt: { not: null, lt: cutoff } },
  });
  const expired = await client.authToken.deleteMany({
    where: { expiresAt: { lt: cutoff } },
  });

  return used.count + expired.count;
}

/**
 * Constant-time comparison of two hex digests. Used where a token is
 * compared outside the database lookup.
 */
export function tokensEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, 'hex');
  const bufferB = Buffer.from(b, 'hex');
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}
