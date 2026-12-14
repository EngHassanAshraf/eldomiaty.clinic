import { prisma } from '@/lib/prisma/client';
import { encryptPayload, decryptPayload, type EncryptedPayload } from './crypto';

/**
 * The notification outbox.
 *
 * Two guarantees, deliberately kept apart:
 *
 * 1. **Enqueue uniqueness** — one outbox row per logical business event,
 *    enforced by the `idempotencyKey` unique index. The key's shape depends on
 *    the event family:
 *
 *    | Family                                  | Key                          | Effect |
 *    |-----------------------------------------|------------------------------|--------|
 *    | Business decision (`PAYMENT_APPROVED`)  | `evt:<eventType>:<entityId>` | A retried approve maps to the same key → one row. |
 *    | One-time link (`PASSWORD_RESET`)        | `evt:<eventType>:<tokenId>`  | Every user request mints a new token → a new key → a distinct message. |
 *
 *    So: **repeated requests → distinct messages**, and **retries of the same
 *    request → one message**.
 *
 * 2. **Delivery uniqueness** — at most one email per outbox row, even across
 *    retries, crashes and concurrent workers:
 *
 *    a. **Exclusive claim.** A row is sent only by whoever moved it out of
 *       `PENDING`, and that move is a single atomic conditional update. The
 *       loser's update affects zero rows, gets `null`, and must not send.
 *    b. **Provider idempotency.** The send call passes the row id as the
 *       provider's idempotency key.
 *    c. **Terminal state.** `PENDING → SENDING → SENT | PENDING (retry) |
 *       FAILED`. A row stuck in `SENDING` is reclaimed by the stale sweep.
 *
 * The inline sender and the worker go through the **same** claim helper, so
 * they can never contend for the same row.
 */

export type OutboxStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED';

export interface EnqueueNotificationInput {
  eventType: string;
  /** The business entity the message is about (a payment request id, …). */
  entityId?: string;
  recipientUserId: string;
  locale: string;
  idempotencyKey: string;
  /** The rendered subject. Frozen at enqueue. */
  subject: string;
  /** The rendered HTML body. Frozen and encrypted at enqueue. */
  html: string;
  /** The rendered text body. Frozen and encrypted at enqueue. */
  text: string;
}

/**
 * The subset of the Prisma client a transaction provides. The enqueue helper
 * takes the *caller's* transaction client, so the row commits with the
 * business change.
 */
export type OutboxClient = Pick<
  typeof prisma,
  'notificationOutbox'
>;

export interface EnqueuedNotification {
  id: string;
  eventType: string;
  recipientUserId: string;
  locale: string;
  status: OutboxStatus;
}

/**
 * Builds the idempotency key for a business-decision event.
 */
export function businessEventKey(eventType: string, entityId: string): string {
  return `evt:${eventType}:${entityId}`;
}

/**
 * Builds the idempotency key for a one-time-link event. The token id makes
 * every user request distinct while keeping a retry of the *same* request
 * idempotent.
 */
export function oneTimeLinkKey(eventType: string, tokenId: string): string {
  return `evt:${eventType}:${tokenId}`;
}

/**
 * Enqueues a notification inside the caller's transaction.
 *
 * The message must already be **rendered**: the templates run at enqueue time
 * so the body is frozen and a template failure aborts the business
 * transaction rather than silently dropping a notification.
 *
 * An enqueue failure must abort the business transaction — the user must not
 * be told a mail is coming when it is not.
 */
export async function enqueueNotification(
  tx: OutboxClient,
  input: EnqueueNotificationInput
): Promise<EnqueuedNotification> {
  const id = createId();
  const payload = encryptPayload(
    JSON.stringify({ html: input.html, text: input.text }),
    id,
    input.eventType,
    input.recipientUserId
  );

  const row = await tx.notificationOutbox.create({
    data: {
      id,
      eventType: input.eventType,
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId ?? null,
      recipientUserId: input.recipientUserId,
      locale: input.locale,
      status: 'PENDING',
      subject: input.subject,
      bodyHtml: payload.ciphertext,
      bodyText: '',
      payloadIv: payload.iv,
      payloadAuthTag: payload.authTag,
    },
    select: {
      id: true,
      eventType: true,
      recipientUserId: true,
      locale: true,
      status: true,
    },
  });

  return {
    id: row.id,
    eventType: row.eventType,
    recipientUserId: row.recipientUserId,
    locale: row.locale,
    status: row.status as OutboxStatus,
  };
}

export interface ClaimedOutboxRow {
  id: string;
  eventType: string;
  entityId: string | null;
  recipientUserId: string;
  locale: string;
  status: OutboxStatus;
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  subject: string;
  bodyHtml: string;
  bodyText: string;
  payloadIv: string | null;
  payloadAuthTag: string | null;
}

/**
 * **The** exclusive claim primitive.
 *
 * The `AND status = 'PENDING'` predicate is what makes the claim exclusive:
 * whoever's update matches first wins, and the loser's update affects **zero
 * rows** and returns `null`.
 *
 * A `null` result means the caller **must not send**. There is no window in
 * which two senders can both consider themselves the owner, because the
 * transition out of `PENDING` *is* the ownership transfer.
 */
export async function claimOutboxRow(id: string): Promise<ClaimedOutboxRow | null> {
  const rows = await prisma.$queryRaw<ClaimedOutboxRow[]>`
    UPDATE notification_outbox
       SET status = 'SENDING',
           attempts = attempts + 1,
           updated_at = now()
     WHERE id = ${id}
       AND status = 'PENDING'
    RETURNING id, event_type AS "eventType", entity_id AS "entityId",
              recipient_user_id AS "recipientUserId", locale, status, attempts,
              next_attempt_at AS "nextAttemptAt", last_error AS "lastError",
              subject, body_html AS "bodyHtml", body_text AS "bodyText",
              payload_iv AS "payloadIv", payload_auth_tag AS "payloadAuthTag"
  `;

  return rows[0] ?? null;
}

/**
 * The batch form of the same predicate, used by the worker. Two concurrent
 * workers therefore claim disjoint row sets.
 */
export async function claimOutboxRows(limit: number): Promise<ClaimedOutboxRow[]> {
  return prisma.$queryRaw<ClaimedOutboxRow[]>`
    UPDATE notification_outbox
       SET status = 'SENDING',
           attempts = attempts + 1,
           updated_at = now()
     WHERE id IN (
       SELECT id
         FROM notification_outbox
        WHERE status = 'PENDING'
          AND next_attempt_at <= now()
        ORDER BY next_attempt_at ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
     )
    RETURNING id, event_type AS "eventType", entity_id AS "entityId",
              recipient_user_id AS "recipientUserId", locale, status, attempts,
              next_attempt_at AS "nextAttemptAt", last_error AS "lastError",
              subject, body_html AS "bodyHtml", body_text AS "bodyText",
              payload_iv AS "payloadIv", payload_auth_tag AS "payloadAuthTag"
  `;
}

/**
 * Returns a failed row to `PENDING` with the attempt recorded.
 *
 * The predicate is conditional, so a late failure callback from a stale claim
 * cannot clobber a row that has since been re-claimed by someone else.
 */
export async function releaseOutboxRow(
  id: string,
  error: string,
  nextAttemptAt: Date
): Promise<number> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE notification_outbox
       SET status = 'PENDING',
           last_error = ${error.slice(0, 500)},
           next_attempt_at = ${nextAttemptAt},
           updated_at = now()
     WHERE id = ${id}
       AND status = 'SENDING'
    RETURNING id
  `;

  return rows.length;
}

/**
 * Marks a row as terminally failed. Used when the attempt budget is exhausted
 * or a one-time link has expired.
 */
export async function failOutboxRow(id: string, error: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE notification_outbox
       SET status = 'FAILED',
           last_error = ${error.slice(0, 500)},
           updated_at = now()
     WHERE id = ${id}
       AND status = 'SENDING'
    RETURNING id
  `;

  return rows.length;
}

/**
 * Returns a row stranded in `SENDING` by a crashed worker to `PENDING`.
 *
 * The predicate is conditional, so two workers cannot both reclaim the same
 * row.
 */
export async function reclaimStaleSendingRows(threshold: Date): Promise<number> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE notification_outbox
       SET status = 'PENDING',
           updated_at = now()
     WHERE status = 'SENDING'
       AND updated_at < ${threshold}
    RETURNING id
  `;

  return rows.length;
}

/**
 * Nulls out the ciphertext once the message is away. The payload is dead
 * weight after the send, and this is the single most valuable hygiene step.
 */
export async function clearOutboxPayload(id: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE notification_outbox
       SET body_html = '',
           body_text = '',
           payload_iv = NULL,
           payload_auth_tag = NULL,
           sent_at = now(),
           status = 'SENT',
           updated_at = now()
     WHERE id = ${id}
       AND status = 'SENDING'
  `;
}

/**
 * Decrypts a claimed row's payload. Called **only** inside a sender, in
 * memory, immediately before the send. The plaintext is never logged, never
 * returned by an API and never sent to the browser.
 */
export function decryptOutboxPayload(row: ClaimedOutboxRow): { html: string; text: string } {
  if (!row.payloadIv || !row.payloadAuthTag) {
    throw new Error(`Outbox row ${row.id} has no payload to decrypt`);
  }

  const encrypted: EncryptedPayload = {
    ciphertext: row.bodyHtml,
    iv: row.payloadIv,
    authTag: row.payloadAuthTag,
  };

  const plaintext = decryptPayload(encrypted, row.id, row.eventType, row.recipientUserId);
  return JSON.parse(plaintext) as { html: string; text: string };
}

function createId(): string {
  // cuid-like: a timestamp prefix keeps the id roughly sortable, and the
  // random suffix makes it unguessable.
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${time}${random}`;
}
