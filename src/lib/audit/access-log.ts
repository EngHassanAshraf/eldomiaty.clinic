import { prisma } from '@/lib/prisma/client';
import { logError } from '@/lib/log';

/**
 * The medical file access log.
 *
 * `MedicalFileAccessLog` has existed in the schema since before the release
 * work, with five indexes and a `viewedAt` index sorted descending — and
 * **nothing ever wrote to it**. The table was a promise nobody kept.
 *
 * This module is the single writer. It records *who* viewed *which* file
 * *when*, and nothing else:
 *
 * - No IP address. The table has no column for one, and adding one would
 *   create a second, differently-governed record of the same event. The
 *   `AuditLog` table already has an `ipAddress` column for that, with its own
 *   rules.
 * - No user agent, no referrer, no file title, no clinical content.
 *
 * A failed write must never break a view. The patient is reading their own
 * medical file; failing that request because an access-log insert failed
 * would be a worse outcome than a missing log row. The failure is logged with
 * a stable marker so it is visible.
 */

export type FileAccessKind = 'full-access' | 'preview';

export interface RecordFileAccessOptions {
  /** The access kind. Recorded in the log's own table, not in a metadata blob. */
  kind: FileAccessKind;
}

/**
 * Records one access to a medical file.
 *
 * The row carries **only** the user and the file. There is no IP address and
 * no request object: the table has no column for one, and the `AuditLog`
 * table already has an `ipAddress` column with its own rules. Two
 * differently-governed records of the same event would be a liability.
 *
 * Returns `true` when the row was written, `false` when the write failed.
 */
export async function recordFileAccess(
  userId: string,
  fileId: string,
  kind: FileAccessKind
): Promise<boolean> {
  try {
    await prisma.medicalFileAccessLog.create({
      data: { userId, fileId },
    });
    return true;
  } catch (e) {
    logError({
      route: 'internal/access-log',
      method: 'WRITE',
      requestId: 'file-access',
      errorName: 'AccessLogWriteFailed',
      code: kind,
      stack: e instanceof Error ? e.stack : undefined,
    });
    return false;
  }
}

/**
 * The number of times a user has viewed a file.
 */
export async function countFileAccess(userId: string, fileId: string): Promise<number> {
  return prisma.medicalFileAccessLog.count({ where: { userId, fileId } });
}

/**
 * The most recent access rows, newest first. Used by the admin viewer (B10).
 */
export async function listRecentFileAccess(limit: number, fileId?: string) {
  return prisma.medicalFileAccessLog.findMany({
    where: fileId ? { fileId } : undefined,
    orderBy: { viewedAt: 'desc' },
    take: Math.min(Math.max(limit, 1), 200),
    include: {
      user: { select: { id: true, name: true } },
      file: { select: { id: true, title: true } },
    },
  });
}
