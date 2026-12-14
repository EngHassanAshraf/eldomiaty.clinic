import { prisma } from '@/lib/prisma/client';
import { sendEmail } from './resend';
import {
  claimOutboxRow,
  clearOutboxPayload,
  failOutboxRow,
  releaseOutboxRow,
  decryptOutboxPayload,
  type ClaimedOutboxRow,
} from './outbox';
import { logError } from '@/lib/log';

/**
 * The outbox sender.
 *
 * **The exclusive claim is taken before the send, always.** Both the inline
 * path (C4) and the worker (C5) go through `claimOutboxRow`. A row is sent
 * only by whoever moved it out of `PENDING`; the loser gets `null` and must
 * not send at all.
 *
 * The provider's idempotency key is the **row id**, so a re-send after a
 * crash is a no-op at the provider — provided the payload is identical, which
 * it is because the message was frozen at enqueue time.
 */

export const OUTBOX_EVENT_TYPES = {
  PAYMENT_APPROVED: 'PAYMENT_APPROVED',
  PAYMENT_REJECTED: 'PAYMENT_REJECTED',
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
} as const;

export type OutboxEventType = (typeof OUTBOX_EVENT_TYPES)[keyof typeof OUTBOX_EVENT_TYPES];

/**
 * The retry schedule.
 *
 * Every attempt must fall inside the provider's 24-hour idempotency window.
 * The schedule is 5 m → 15 m → 1 h → 3 h → 6 h, six attempts, the last at
 * **+10 h 20 m** — 13 h 40 m of margin. A retry past the window would carry
 * an idempotency key the provider has forgotten, and the mail would be sent a
 * second time.
 */
export const BACKOFF_SCHEDULE_MS = [
  5 * 60_000,
  15 * 60_000,
  60 * 60_000,
  3 * 60 * 60_000,
  6 * 60 * 60_000,
] as const;

export const MAX_ATTEMPTS = BACKOFF_SCHEDULE_MS.length + 1;

/**
 * The attempt number (1-based) that follows the given attempt.
 */
export function nextAttemptNumber(attempts: number): number {
  return attempts + 1;
}

/**
 * The delay before the given attempt number (1-based).
 *
 * Attempt 1 is immediate; attempt N waits `BACKOFF_SCHEDULE_MS[N - 2]`.
 */
export function backoffForAttempt(attempt: number): number {
  if (attempt <= 1) return 0;
  const index = Math.min(attempt - 2, BACKOFF_SCHEDULE_MS.length - 1);
  return BACKOFF_SCHEDULE_MS[index];
}

/**
 * The total time from the first attempt to the last one. Must stay below the
 * provider's 24-hour window.
 */
export function totalBackoffMs(): number {
  return BACKOFF_SCHEDULE_MS.reduce((sum, delay) => sum + delay, 0);
}

/**
 * The next attempt time for a row, or `null` when the budget is exhausted.
 */
export function nextAttemptAt(attempts: number, from: Date = new Date()): Date | null {
  const attempt = nextAttemptNumber(attempts);
  if (attempt > MAX_ATTEMPTS) return null;
  return new Date(from.getTime() + backoffForAttempt(attempt));
}

export interface DeliveryResult {
  /** False when the row was already claimed by someone else. */
  sent: boolean;
  ok?: boolean;
  error?: string;
  /** True when the failure was a duplicate-payload conflict, which is a bug. */
  conflict?: boolean;
}

/**
 * Sends one claimed row.
 *
 * The caller must have already claimed it. The address is read from `User` at
 * send time — the outbox deliberately stores no address.
 */
export async function deliverNotification(row: ClaimedOutboxRow): Promise<DeliveryResult> {
  let payload: { html: string; text: string };
  try {
    payload = decryptOutboxPayload(row);
  } catch (e) {
    // The payload cannot be decrypted — the row is unusable. Fail it
    // terminally rather than retrying it forever.
    await failOutboxRow(row.id, 'payload_undecryptable');
    logError({
      route: 'internal/notifications',
      method: 'SEND',
      requestId: row.id,
      errorName: 'NotificationPayloadUndecryptable',
      code: row.eventType,
      stack: e instanceof Error ? e.stack : undefined,
    });
    return { sent: true, ok: false, error: 'payload_undecryptable' };
  }

  const recipient = await prisma.user.findUnique({
    where: { id: row.recipientUserId },
    select: { email: true, isActive: true },
  });

  if (!recipient) {
    await failOutboxRow(row.id, 'recipient_not_found');
    return { sent: true, ok: false, error: 'recipient_not_found' };
  }

  const result = await sendEmail({
    to: recipient.email,
    subject: row.subject,
    html: payload.html,
    text: payload.text,
    // The row id is the provider's idempotency key. It is stable across
    // retries, which is the whole point.
    idempotencyKey: row.id,
  });

  if (result.ok) {
    await clearOutboxPayload(row.id);
    return { sent: true, ok: true };
  }

  // A 409 means the payload changed under the same key. That is a bug, and
  // retrying it will fail identically — so it is not retryable.
  if (result.retryable === false) {
    await failOutboxRow(row.id, result.error ?? 'provider_error');
    return { sent: true, ok: false, error: result.error, conflict: result.error?.includes('409') };
  }

  const next = nextAttemptAt(row.attempts);
  if (!next) {
    await failOutboxRow(row.id, result.error ?? 'provider_error');
    return { sent: true, ok: false, error: 'attempts_exhausted' };
  }

  await releaseOutboxRow(row.id, result.error ?? 'provider_error', next);
  return { sent: true, ok: false, error: result.error };
}

/**
 * Claims a row and sends it — but only if the claim succeeds.
 *
 * A `null` claim means the worker already owns the row: this path does not
 * send, and does not touch the row's status.
 */
export async function claimAndDeliver(id: string): Promise<DeliveryResult> {
  const row = await claimOutboxRow(id);
  if (!row) {
    return { sent: false };
  }
  return deliverNotification(row);
}

/**
 * Inline delivery right after enqueue, for callers that have just committed.
 *
 * First-attempt latency matters: one-time links live 30 minutes by default,
 * so they cannot wait for the daily worker sweep. A failure here never fails
 * the caller — the row stays PENDING (or is released with a backoff) for the
 * worker to retry.
 */
export async function deliverEnqueuedBestEffort(
  id: string | null | undefined
): Promise<DeliveryResult | null> {
  if (!id) return null;
  try {
    return await claimAndDeliver(id);
  } catch (e) {
    logError({
      route: 'internal/notifications',
      method: 'SEND',
      requestId: id,
      errorName: 'NotificationInlineDeliveryFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return null;
  }
}
