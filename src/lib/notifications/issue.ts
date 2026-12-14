import { AuthTokenPurpose } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import {
  createAuthToken,
  invalidateUnusedTokens,
  type AuthTokenClient,
} from '@/lib/auth/auth-tokens';
import { enqueueNotification, oneTimeLinkKey, type OutboxClient } from '@/lib/notifications/outbox';
import { deliverEnqueuedBestEffort } from '@/lib/notifications/sender';
import { emailVerification, passwordReset } from '@/lib/notifications/templates';
import { logError } from '@/lib/log';
import { resolveLocale } from '@/lib/notifications/templates';

/**
 * Issuing one-time-link notifications.
 *
 * The flow is the same for a verification link and a password-reset link:
 *
 * 1. Mint a **fresh** token and invalidate every previous unused token of the
 *    same purpose, so only the newest link works.
 * 2. Render the message — with the raw token inside — and enqueue it with the
 *    token row, in the caller's transaction.
 * 3. The raw token goes into the **encrypted** outbox payload, never into the
 *    database in plaintext and never into a log line.
 *
 * The enqueue is inside the same transaction as the business change, so the
 * token row and the outbox row commit together. A token or enqueue failure
 * aborts the transaction — except where the caller explicitly opts into
 * best-effort (see `issueVerificationFor`).
 */

function appUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL;
  if (!url) {
    throw new Error(
      'NEXT_PUBLIC_APP_URL is not set. One-time links cannot be built without it (see .env.example).'
    );
  }
  return url;
}

export interface IssueLinkInput {
  userId: string;
  patientName: string;
  locale?: string | null;
  /** The caller's transaction client, so the token and the outbox commit together. */
  client?: OutboxClient;
  tokenClient?: AuthTokenClient;
}

export interface IssuedLink {
  tokenId: string;
  rawToken: string;
  outboxId: string;
}

/**
 * Mints a fresh token, invalidates the previous ones, and enqueues the
 * verification email.
 */
export async function issueVerificationFor(input: IssueLinkInput): Promise<IssuedLink> {
  const { userId, patientName, locale } = input;
  const tokenClient = input.tokenClient ?? (input.client as unknown as AuthTokenClient)?? (prisma as unknown as AuthTokenClient);
  const outboxClient = input.client ?? (prisma as unknown as OutboxClient);

  await invalidateUnusedTokens(userId, AuthTokenPurpose.EMAIL_VERIFICATION, tokenClient);

  const token = await createAuthToken(
    userId,
    AuthTokenPurpose.EMAIL_VERIFICATION,
    undefined,
    tokenClient
  );

  const message = emailVerification({
    locale: resolveLocale(locale),
    patientName,
    rawToken: token.rawToken,
    appUrl: appUrl(),
  });

  const enqueued = await enqueueNotification(outboxClient, {
    eventType: 'EMAIL_VERIFICATION',
    entityId: token.id,
    recipientUserId: userId,
    locale: resolveLocale(locale),
    idempotencyKey: oneTimeLinkKey('EMAIL_VERIFICATION', token.id),
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  // No caller transaction: the row is already committed, so send now rather
  // than leaving a 30-minute link to the daily worker sweep.
  if (!input.client) await deliverEnqueuedBestEffort(enqueued.id);

  return { tokenId: token.id, rawToken: token.rawToken, outboxId: enqueued.id };
}

/**
 * Mints a fresh reset token, invalidates the previous ones, and enqueues the
 * reset email.
 */
export async function issuePasswordResetFor(input: IssueLinkInput): Promise<IssuedLink> {
  const { userId, patientName, locale } = input;
  const tokenClient = input.tokenClient ?? (prisma as unknown as AuthTokenClient);
  const outboxClient = input.client ?? (prisma as unknown as OutboxClient);

  await invalidateUnusedTokens(userId, AuthTokenPurpose.PASSWORD_RESET, tokenClient);

  const token = await createAuthToken(
    userId,
    AuthTokenPurpose.PASSWORD_RESET,
    undefined,
    tokenClient
  );

  const message = passwordReset({
    locale: resolveLocale(locale),
    patientName,
    rawToken: token.rawToken,
    appUrl: appUrl(),
  });

  const enqueued = await enqueueNotification(outboxClient, {
    eventType: 'PASSWORD_RESET',
    entityId: token.id,
    recipientUserId: userId,
    locale: resolveLocale(locale),
    idempotencyKey: oneTimeLinkKey('PASSWORD_RESET', token.id),
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  if (!input.client) await deliverEnqueuedBestEffort(enqueued.id);

  return { tokenId: token.id, rawToken: token.rawToken, outboxId: enqueued.id };
}

/**
 * Issues a verification link without failing the surrounding operation.
 *
 * This is the one deliberate exception to "an enqueue failure must abort the
 * transaction": a patient who has just registered must not be locked out
 * because a mail could not be queued. The failure is logged with a stable
 * marker so it is visible rather than silent.
 */
export async function issueVerificationBestEffort(input: IssueLinkInput): Promise<IssuedLink | null> {
  try {
    return await issueVerificationFor(input);
  } catch (e) {
    logError({
      route: 'auth/register',
      method: 'POST',
      requestId: 'verification-issue',
      errorName: 'VerificationIssueFailed',
      code: 'EMAIL_VERIFICATION',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return null;
  }
}
