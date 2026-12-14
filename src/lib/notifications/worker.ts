import { prisma } from '@/lib/prisma/client';
import { claimOutboxRows, reclaimStaleSendingRows } from './outbox';
import { deliverNotification } from './sender';
import { purgeExpiredAuthTokens } from '@/lib/auth/auth-tokens';
import { logError } from '@/lib/log';

/**
 * The notification worker.
 *
 * It is the **second** sender, and it shares the exclusive-claim primitive
 * with the inline sender. That is what makes it safe to run concurrently with
 * the inline path: both go through `claimOutboxRow` / `claimOutboxRows`, and
 * the loser of the race never sends.
 *
 * The worker exists for two cases the inline path cannot cover:
 *
 * 1. A send that failed transiently needs a retry on the backoff schedule.
 * 2. A row stranded in `SENDING` by a crashed worker needs reclaiming.
 *
 * The worker never re-renders a message. The payload was frozen at enqueue
 * time, so a retry presents an identical payload to the provider and the
 * provider's idempotency guarantee holds.
 */

/**
 * How long a row may sit in `SENDING` before it is considered stranded.
 *
 * The provider call times out after 5 seconds, so 10 minutes is a very
 * generous margin — a row that has been `SENDING` for that long is not being
 * worked on by anyone.
 */
export const STALE_SENDING_THRESHOLD_MS = 10 * 60 * 1000;

/**
 * How many rows one worker pass claims.
 */
export const DEFAULT_BATCH_SIZE = 20;

export interface WorkerPassResult {
  claimed: number;
  sent: number;
  failed: number;
  released: number;
  reclaimed: number;
  purgedTokens: number;
}

/**
 * Runs one worker pass.
 *
 * The pass is safe to run concurrently with itself and with the inline
 * sender.
 */
export async function runWorkerPass(batchSize = DEFAULT_BATCH_SIZE): Promise<WorkerPassResult> {
  const result: WorkerPassResult = {
    claimed: 0,
    sent: 0,
    failed: 0,
    released: 0,
    reclaimed: 0,
    purgedTokens: 0,
  };

  // 1. Reclaim rows stranded by a crashed worker.
  try {
    const threshold = new Date(Date.now() - STALE_SENDING_THRESHOLD_MS);
    result.reclaimed = await reclaimStaleSendingRows(threshold);
  } catch (e) {
    logError({
      route: 'internal/worker',
      method: 'RECLAIM',
      requestId: 'worker-reclaim',
      errorName: 'WorkerReclaimFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
  }

  // 2. Claim the due rows.
  let rows;
  try {
    rows = await claimOutboxRows(batchSize);
  } catch (e) {
    logError({
      route: 'internal/worker',
      method: 'CLAIM',
      requestId: 'worker-claim',
      errorName: 'WorkerClaimFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return result;
  }

  result.claimed = rows.length;

  // 3. Send each claimed row. The claim is already exclusive, so these sends
  //    cannot collide with the inline sender.
  for (const row of rows) {
    try {
      const delivery = await deliverNotification(row);
      if (delivery.ok) {
        result.sent += 1;
      } else if (delivery.error === 'attempts_exhausted') {
        result.failed += 1;
      } else {
        result.released += 1;
      }
    } catch (e) {
      // `deliverNotification` handles its own failures; reaching here means
      // something unexpected. The row stays in `SENDING` and is reclaimed by
      // the next pass.
      result.failed += 1;
      logError({
        route: 'internal/worker',
        method: 'SEND',
        requestId: row.id,
        errorName: 'WorkerSendFailed',
        code: row.eventType,
        stack: e instanceof Error ? e.stack : undefined,
      });
    }
  }

  // 4. Purge the expired one-time tokens.
  try {
    result.purgedTokens = await purgeExpiredAuthTokens();
  } catch (e) {
    logError({
      route: 'internal/worker',
      method: 'PURGE',
      requestId: 'worker-purge',
      errorName: 'WorkerPurgeFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
  }

  return result;
}

/**
 * The number of rows waiting to be sent, for the admin dashboard.
 */
export async function countPendingNotifications(): Promise<number> {
  return prisma.notificationOutbox.count({ where: { status: 'PENDING' } });
}
