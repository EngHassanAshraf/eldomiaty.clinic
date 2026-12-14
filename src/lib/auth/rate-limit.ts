import { createHmac } from 'node:crypto';
import { prisma } from '@/lib/prisma/client';

/**
 * Rate limiting.
 *
 * Two guarantees, kept apart on purpose:
 *
 * 1. **No personal data at rest.** Every bucket key derived from an email,
 *    phone number or IP address is `HMAC-SHA256(RATE_LIMIT_SALT, scope + '|' +
 *    normalizedIdentifier)`. A plain SHA-256 of an identifier is forbidden
 *    anywhere in this codebase: it is trivially reversible by rainbow table,
 *    which is the exact failure this module exists to prevent.
 *
 * 2. **Cross-bucket separation.** The scope is the *first* argument to the
 *    HMAC, so the same address under `login:email` and `forgot:email` produces
 *    two unrelated keys. A row in one bucket reveals nothing about the other.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Scopes — a closed set, never caller-supplied free text
// ─────────────────────────────────────────────────────────────────────────────

export const RATE_LIMIT_SCOPES = [
  'login:ip',
  'login:email',
  'login:phone',
  'register:ip',
  'register:email',
  'register:phone',
  'refresh:ip',
  'forgot:ip',
  'forgot:email',
  'verify:ip',
  'resend:user',
  'booking:ip',
  'booking:user',
] as const;

export type RateLimitScope = (typeof RATE_LIMIT_SCOPES)[number];

/**
 * The audit namespace uses the *same* salt but a *different* scope family, so
 * an audit hash cannot be used to compute a rate-limit key and vice versa.
 */
export type AuditScope = 'audit:email' | 'audit:ip';

export type BucketScope = RateLimitScope | AuditScope;

const MIN_SALT_LENGTH = 32;

/**
 * Returns the rate-limit salt, throwing if it is missing or too short.
 *
 * It must never fall back to an unkeyed hash: an unkeyed fallback silently
 * reintroduces the vulnerability this module closes.
 */
export function getRateLimitSalt(): string {
  const salt = process.env.RATE_LIMIT_SALT;

  if (typeof salt !== 'string' || salt.length === 0) {
    throw new Error(
      'RATE_LIMIT_SALT is missing. Set it to at least 32 random characters in the environment.'
    );
  }

  if (salt.length < MIN_SALT_LENGTH) {
    throw new Error(
      `RATE_LIMIT_SALT is too short (${salt.length} characters). It must be at least ${MIN_SALT_LENGTH} characters long.`
    );
  }

  return salt;
}

// ─────────────────────────────────────────────────────────────────────────────
// Normalisation
// ─────────────────────────────────────────────────────────────────────────────

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Canonicalises an IP address.
 *
 * IPv4 dotted quads are returned as-is. IPv6 is lowercased and the longest
 * run of zero groups is compressed to `::` so that the two textual forms of
 * the same address produce the same key.
 */
export function normalizeIp(value: string): string {
  const trimmed = value.trim().toLowerCase();

  if (trimmed.includes(':')) {
    const rawGroups = trimmed.split(':');
    if (rawGroups.length !== 8) return trimmed;

    // Each group is a 16-bit hex value: strip leading zeros but keep one
    // digit, so "0000" becomes "0" and "0db8" becomes "db8".
    const groups = rawGroups.map((group) => group.replace(/^0+(?=.)/, ''));

    // A group is a zero group when every character is '0' — "0", "00" and
    // "0000" are all the same value.
    const isZeroGroup = (group: string) => /^0+$/.test(group);

    let bestStart = -1;
    let bestLength = 0;
    let currentStart = -1;
    let currentLength = 0;

    for (let i = 0; i < groups.length; i += 1) {
      if (isZeroGroup(groups[i])) {
        if (currentStart === -1) currentStart = i;
        currentLength += 1;
        if (currentLength > bestLength) {
          bestLength = currentLength;
          bestStart = currentStart;
        }
      } else {
        currentStart = -1;
        currentLength = 0;
      }
    }

    if (bestLength < 2) return groups.join(':');

    const head = groups.slice(0, bestStart).join(':');
    const tail = groups.slice(bestStart + bestLength).join(':');
    return `${head}::${tail}`;
  }

  return trimmed;
}

// ─────────────────────────────────────────────────────────────────────────────
// Key derivation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a bucket key: `HMAC-SHA256(salt, scope + '|' + normalizedIdentifier)`.
 */
export function buildBucketKey(scope: BucketScope, identifier: string): string {
  const salt = getRateLimitSalt();
  const normalized = normalizeIdentifier(scope, identifier);
  return createHmac('sha256', salt).update(`${scope}|${normalized}`).digest('hex');
}

function normalizeIdentifier(scope: BucketScope, identifier: string): string {
  if (scope.endsWith(':email') || scope === 'audit:email') {
    return normalizeEmail(identifier);
  }
  if (scope.endsWith(':phone')) {
    return normalizePhone(identifier);
  }
  if (scope.endsWith(':ip') || scope === 'audit:ip') {
    return normalizeIp(identifier);
  }
  // `:user` scopes take a user id, which is already opaque.
  return identifier;
}

// ─────────────────────────────────────────────────────────────────────────────
// Failure classification
// ─────────────────────────────────────────────────────────────────────────────

export type RateLimitFailure =
  /** A deployment defect: the RPC or the table is missing or misconfigured. */
  | { kind: 'unavailable'; sqlstate?: string }
  /** A transient database outage. */
  | { kind: 'outage'; sqlstate?: string };

/**
 * SQLSTATE codes that mean "the limiter is not there" — a deployment defect.
 * These FAIL CLOSED: a limiter that is silently absent is worse than no
 * limiter, because it is believed to be there.
 */
const UNAVAILABLE_SQLSTATES = new Set(['42P01', '42883', '42501', '3F000']);

/**
 * SQLSTATE codes that mean "the database is temporarily unreachable".
 * These FAIL OPEN: the protected operation needs the same database, so
 * refusing it adds no security gain.
 */
const OUTAGE_SQLSTATES = new Set(['57P01', '08006', '08003', '08000', '53300']);

function readSqlstate(e: unknown): string | undefined {
  if (!e || typeof e !== 'object') return undefined;
  const code = (e as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Classifies a rate-limit failure by **Postgres SQLSTATE code only**.
 *
 * It must never classify by message substring: message text varies by locale
 * and by driver, while the SQLSTATE code is stable.
 */
export function classifyRateLimitError(e: unknown): RateLimitFailure {
  const sqlstate = readSqlstate(e);

  if (sqlstate && UNAVAILABLE_SQLSTATES.has(sqlstate)) {
    return { kind: 'unavailable', sqlstate };
  }
  if (sqlstate && OUTAGE_SQLSTATES.has(sqlstate)) {
    return { kind: 'outage', sqlstate };
  }

  // An unknown code is treated as a deployment defect: the safe direction is
  // to refuse the operation loudly rather than to silently disable the
  // control.
  return { kind: 'unavailable', sqlstate };
}

// ─────────────────────────────────────────────────────────────────────────────
// The check
// ─────────────────────────────────────────────────────────────────────────────

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface CheckRateLimitOptions {
  scope: BucketScope;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

interface RateLimitHitRow {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
}

/**
 * Counts one hit against a bucket and reports whether the caller may proceed.
 *
 * The SQL is a tagged template — the values are bound parameters, never
 * interpolated into the statement.
 */
export async function checkRateLimit(options: CheckRateLimitOptions): Promise<RateLimitResult> {
  const key = buildBucketKey(options.scope, options.identifier);

  const rows = await prisma.$queryRaw<RateLimitHitRow[]>`
    SELECT * FROM rate_limit_hit(
      ${key}::text,
      ${options.limit}::integer,
      ${options.windowSeconds}::integer
    )
  `;

  const row = rows[0];
  if (!row) {
    throw new Error('rate_limit_hit returned no rows');
  }

  return {
    allowed: row.allowed,
    remaining: row.remaining,
    retryAfterSeconds: row.retry_after_seconds,
  };
}

/**
 * A reserved key used only by the boot-time probe. It never counts against a
 * real bucket, and it is excluded from the cleanup sweep by prefix.
 */
export const RATE_LIMIT_PROBE_KEY = '__healthcheck__';

/**
 * Verifies that the rate-limit RPC exists and is callable.
 *
 * Throws if it is not. Called from `src/instrumentation.ts` at boot, so a
 * missing or misconfigured RPC is a **deploy-time** failure rather than a
 * runtime surprise that silently disables the limiter.
 */
export async function assertRateLimitRpcAvailable(): Promise<void> {
  await prisma.$queryRaw`SELECT * FROM rate_limit_hit(${RATE_LIMIT_PROBE_KEY}, 1, 1)`;
}
