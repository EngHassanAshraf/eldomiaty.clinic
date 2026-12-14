import { RetentionDataType } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { logError } from '@/lib/log';
import { deletePdf } from '@/lib/storage/files';

/**
 * Data retention.
 *
 * Two operations live here, and they are deliberately different:
 *
 * 1. **The sweep** — an automated deletion of data that is older than its
 *    retention policy. It only ever touches the *log-like* tables: access
 *    logs, audit logs, delivered outbox rows, expired rate-limit buckets and
 *    expired auth tokens. It **never** touches a medical file. Deleting a
 *    patient's medical file is a clinical and legal decision, and it is made
 *    by a human through the manual path, never by a timer.
 *
 * 2. **The manual deletion** — an explicit, audited, admin-initiated
 *    deletion of a specific medical file. It follows the **deletion rule**:
 *    the storage object is deleted first, and the row is deleted only if the
 *    object deletion succeeded.
 *
 * The deletion rule, once more, because it is the single most important
 * behaviour in this module:
 *
 * - Object deleted, row alive → a **recoverable** state. The row still exists
 *   and still points at an empty path, so staff can see the file and act.
 * - Row deleted, object alive → an **invisible orphan**. Nothing points at
 *   the object, so nothing ever cleans it up, and the file stays reachable
 *   by URL.
 *
 * A surviving row is recoverable; a deleted row with a live object is an
 * invisible orphan. So the object goes first.
 */

export interface RetentionPolicyRow {
  dataType: RetentionDataType;
  /** NULL = keep forever. */
  retentionDays: number | null;
  description: string | null;
}

/**
 * Reads the retention policies.
 */
export async function listRetentionPolicies(): Promise<RetentionPolicyRow[]> {
  const rows = await prisma.retentionPolicy.findMany({
    orderBy: { dataType: 'asc' },
    select: { dataType: true, retentionDays: true, description: true },
  });

  return rows.map((row) => ({
    dataType: row.dataType,
    retentionDays: row.retentionDays,
    description: row.description,
  }));
}

/**
 * Updates one retention policy. A NULL `retentionDays` means "keep forever".
 */
export async function updateRetentionPolicy(
  dataType: RetentionDataType,
  retentionDays: number | null
): Promise<void> {
  if (retentionDays !== null) {
    if (!Number.isInteger(retentionDays) || retentionDays < 1) {
      throw new Error('retentionDays must be a positive integer or null');
    }
  }

  await prisma.retentionPolicy.upsert({
    where: { dataType },
    update: { retentionDays },
    create: { dataType, retentionDays },
  });
}

async function retentionDaysFor(dataType: RetentionDataType): Promise<number | null> {
  const row = await prisma.retentionPolicy.findUnique({
    where: { dataType },
    select: { retentionDays: true },
  });
  return row?.retentionDays ?? null;
}

export interface SweepResult {
  dataType: RetentionDataType;
  deleted: number;
  /** True when the policy is "keep forever" and nothing was swept. */
  skipped: boolean;
}

/**
 * Sweeps one data type. Returns the number of rows deleted.
 */
export async function sweepDataType(dataType: RetentionDataType): Promise<SweepResult> {
  const days = await retentionDaysFor(dataType);

  if (days === null) {
    return { dataType, deleted: 0, skipped: true };
  }

  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  switch (dataType) {
    case RetentionDataType.MEDICAL_FILE_ACCESS_LOG: {
      const { count } = await prisma.medicalFileAccessLog.deleteMany({
        where: { viewedAt: { lt: cutoff } },
      });
      return { dataType, deleted: count, skipped: false };
    }

    case RetentionDataType.AUDIT_LOG: {
      const { count } = await prisma.auditLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      return { dataType, deleted: count, skipped: false };
    }

    case RetentionDataType.NOTIFICATION_OUTBOX: {
      // Only *delivered* rows are swept. A pending or failed row is still
      // work to do, and deleting it would silently drop a message.
      const { count } = await prisma.notificationOutbox.deleteMany({
        where: { status: 'SENT', sentAt: { lt: cutoff } },
      });
      return { dataType, deleted: count, skipped: false };
    }

    case RetentionDataType.RATE_LIMIT_BUCKET: {
      const { count } = await prisma.rateLimitBucket.deleteMany({
        where: { expiresAt: { lt: cutoff } },
      });
      return { dataType, deleted: count, skipped: false };
    }

    case RetentionDataType.AUTH_TOKEN: {
      const { count } = await prisma.authToken.deleteMany({
        where: { expiresAt: { lt: cutoff } },
      });
      return { dataType, deleted: count, skipped: false };
    }

    case RetentionDataType.MEDICAL_FILE: {
      // **Never swept.** A medical file is deleted by a human, through
      // `deleteMedicalFile`, and only with an audit row.
      return { dataType, deleted: 0, skipped: true };
    }

    default: {
      return { dataType, deleted: 0, skipped: true };
    }
  }
}

/**
 * Sweeps every data type. The medical file type is always skipped.
 */
export async function runRetentionSweep(): Promise<SweepResult[]> {
  const policies = await prisma.retentionPolicy.findMany({
    select: { dataType: true },
  });

  const results: SweepResult[] = [];
  for (const policy of policies) {
    try {
      results.push(await sweepDataType(policy.dataType));
    } catch (e) {
      logError({
        route: 'internal/retention',
        method: 'SWEEP',
        requestId: 'retention-sweep',
        errorName: 'RetentionSweepFailed',
        code: policy.dataType,
        stack: e instanceof Error ? e.stack : undefined,
      });
      results.push({ dataType: policy.dataType, deleted: 0, skipped: true });
    }
  }

  return results;
}

export type ManualDeletionResult =
  | { status: 'deleted'; fileId: string }
  | { status: 'not-found' }
  | { status: 'storage-failed'; fileId: string; error: string }
  | { status: 'incomplete'; fileId: string; error: string };

/**
 * Deletes one medical file, storage object first.
 *
 * The result distinguishes the three outcomes the deletion rule produces, so
 * the caller can report them accurately:
 *
 * - `deleted` — the object and the row are both gone.
 * - `storage-failed` — the object deletion failed, so the **row was kept**.
 *   The file is still listed and still points at a live object.
 * - `incomplete` — the object was deleted but the row deletion failed. The
 *   row now points at an empty path; it is visible and recoverable, and the
 *   failure is logged so staff can finish the job.
 */
export async function deleteMedicalFile(fileId: string): Promise<ManualDeletionResult> {
  const file = await prisma.file.findUnique({ where: { id: fileId } });
  if (!file) {
    return { status: 'not-found' };
  }

  const paths = [file.storagePath];
  if (file.previewStoragePath) paths.push(file.previewStoragePath);

  // **Storage first.** A per-object failure does not stop the other objects,
  // and a row is only deleted once every object is gone.
  const failures: string[] = [];
  for (const path of paths) {
    try {
      await deletePdf(path);
    } catch (e) {
      failures.push(e instanceof Error ? e.message : 'unknown');
    }
  }

  if (failures.length > 0) {
    // The row is **kept**. A surviving row is recoverable; a deleted row
    // with a live object is an invisible orphan.
    logError({
      route: 'internal/retention',
      method: 'DELETE',
      requestId: fileId,
      errorName: 'DeletionFailed',
      code: `objects:${failures.length}`,
      stack: failures.join('; '),
    });
    return { status: 'storage-failed', fileId, error: failures.join('; ') };
  }

  try {
    await prisma.file.delete({ where: { id: fileId } });
    return { status: 'deleted', fileId };
  } catch (e) {
    // The object is gone but the row survived. The row is visible and
    // recoverable — a staff member can see the file and clean it up.
    logError({
      route: 'internal/retention',
      method: 'DELETE',
      requestId: fileId,
      errorName: 'DeletionIncomplete',
      code: 'row-delete-failed',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return { status: 'incomplete', fileId, error: e instanceof Error ? e.message : 'unknown' };
  }
}
