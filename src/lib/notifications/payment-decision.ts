import { PaymentStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { enqueueNotification, businessEventKey, type OutboxClient } from '@/lib/notifications/outbox';
import { deliverEnqueuedBestEffort } from '@/lib/notifications/sender';
import { paymentApproved, paymentRejected } from '@/lib/notifications/templates';
import { resolveLocale } from '@/lib/notifications/templates';
import { logError } from '@/lib/log';

/**
 * Payment-decision notifications.
 *
 * The message is enqueued **inside** the same transaction as the decision, so
 * a patient is never told their payment was approved unless the approval
 * actually committed — and vice versa.
 *
 * The idempotency key is `evt:<eventType>:<paymentRequestId>`, which means a
 * retried approve maps to the **same** key and therefore to the same outbox
 * row. The unique index on that key is the second line of defence behind the
 * `status = 'PENDING'` guard in the route.
 */

export interface PaymentDecisionNotification {
  userId: string;
  patientName: string;
  locale: string | null | undefined;
  /** The reason shown to the patient when a request is rejected. */
  reason?: string;
}

/**
 * Enqueues the "approved" notification.
 */
export async function enqueuePaymentApproved(
  tx: OutboxClient,
  paymentRequestId: string,
  input: PaymentDecisionNotification
): Promise<string> {
  const locale = resolveLocale(input.locale);
  const message = paymentApproved({
    locale,
    patientName: input.patientName,
  });

  const enqueued = await enqueueNotification(tx, {
    eventType: 'PAYMENT_APPROVED',
    entityId: paymentRequestId,
    recipientUserId: input.userId,
    locale,
    idempotencyKey: businessEventKey('PAYMENT_APPROVED', paymentRequestId),
    subject: message.subject,
    html: message.html,
    text: message.text,
  });
  return enqueued.id;
}

/**
 * Enqueues the "rejected" notification.
 *
 * The reason is the admin's note. It is shown to the patient, so it is
 * rendered into the message body — which is encrypted in the outbox — and it
 * is **not** written to the audit metadata.
 */
export async function enqueuePaymentRejected(
  tx: OutboxClient,
  paymentRequestId: string,
  input: PaymentDecisionNotification
): Promise<string> {
  const locale = resolveLocale(input.locale);
  const reason = input.reason?.trim() || '—';

  const message = paymentRejected({
    locale,
    patientName: input.patientName,
    reason,
  });

  const enqueued = await enqueueNotification(tx, {
    eventType: 'PAYMENT_REJECTED',
    entityId: paymentRequestId,
    recipientUserId: input.userId,
    locale,
    idempotencyKey: businessEventKey('PAYMENT_REJECTED', paymentRequestId),
    subject: message.subject,
    html: message.html,
    text: message.text,
  });
  return enqueued.id;
}

/**
 * Enqueues the decision notification **outside** the business transaction.
 *
 * This is the fallback for the case where the notification cannot be part of
 * the decision transaction — for example when the decision has already
 * committed. A failure is logged with a stable marker and does not undo the
 * decision: the patient must not be left without a decision because a mail
 * could not be queued.
 */
export async function enqueuePaymentDecisionBestEffort(
  eventType: 'PAYMENT_APPROVED' | 'PAYMENT_REJECTED',
  paymentRequestId: string,
  input: PaymentDecisionNotification
): Promise<boolean> {
  try {
    const client = prisma as unknown as OutboxClient;

    const outboxId =
      eventType === 'PAYMENT_APPROVED'
        ? await enqueuePaymentApproved(client, paymentRequestId, input)
        : await enqueuePaymentRejected(client, paymentRequestId, input);
    await deliverEnqueuedBestEffort(outboxId);
    return true;
  } catch (e) {
    logError({
      route: 'internal/notifications',
      method: 'ENQUEUE',
      requestId: 'payment-decision',
      errorName: 'NotificationEnqueueFailed',
      code: eventType,
      stack: e instanceof Error ? e.stack : undefined,
    });
    return false;
  }
}

/**
 * The status a decision moves a request to. Kept here so the route and the
 * notification cannot disagree.
 */
export const DECISION_STATUS = {
  PAYMENT_APPROVED: PaymentStatus.APPROVED,
  PAYMENT_REJECTED: PaymentStatus.REJECTED,
} as const;
