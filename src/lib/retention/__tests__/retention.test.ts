import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFileFindUnique, mockFileDelete, mockDeletePdf, mockLogError, mockPolicyFindUnique, mockPolicyFindMany, mockAccessDeleteMany, mockAuditDeleteMany, mockOutboxDeleteMany, mockBucketDeleteMany, mockTokenDeleteMany } =
  vi.hoisted(() => ({
    mockFileFindUnique: vi.fn(),
    mockFileDelete: vi.fn(),
    mockDeletePdf: vi.fn(),
    mockLogError: vi.fn(),
    mockPolicyFindUnique: vi.fn(),
    mockPolicyFindMany: vi.fn(),
    mockAccessDeleteMany: vi.fn(),
    mockAuditDeleteMany: vi.fn(),
    mockOutboxDeleteMany: vi.fn(),
    mockBucketDeleteMany: vi.fn(),
    mockTokenDeleteMany: vi.fn(),
  }));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    file: { findUnique: mockFileFindUnique, delete: mockFileDelete },
    retentionPolicy: { findUnique: mockPolicyFindUnique, findMany: mockPolicyFindMany },
    medicalFileAccessLog: { deleteMany: mockAccessDeleteMany },
    auditLog: { deleteMany: mockAuditDeleteMany },
    notificationOutbox: { deleteMany: mockOutboxDeleteMany },
    rateLimitBucket: { deleteMany: mockBucketDeleteMany },
    authToken: { deleteMany: mockTokenDeleteMany },
  },
}));

vi.mock('@/lib/storage/files', () => ({
  deletePdf: mockDeletePdf,
}));

vi.mock('@/lib/log', () => ({
  logError: mockLogError,
}));

import { deleteMedicalFile, runRetentionSweep, sweepDataType } from '../retention';
import { RetentionDataType } from '@prisma/client';

beforeEach(() => {
  mockFileFindUnique.mockReset();
  mockFileDelete.mockReset();
  mockDeletePdf.mockReset();
  mockLogError.mockReset();
  mockPolicyFindUnique.mockReset();
  mockPolicyFindMany.mockReset();
  mockAccessDeleteMany.mockReset();
  mockAuditDeleteMany.mockReset();
  mockOutboxDeleteMany.mockReset();
  mockBucketDeleteMany.mockReset();
  mockTokenDeleteMany.mockReset();

  mockFileDelete.mockResolvedValue({ id: 'file-1' });
  mockDeletePdf.mockResolvedValue(undefined);
  mockPolicyFindUnique.mockResolvedValue({ retentionDays: 30 });
  mockPolicyFindMany.mockResolvedValue([]);
});

describe('deleteMedicalFile — the deletion rule', () => {
  it('deletes the storage object before the row', async () => {
    const order: string[] = [];
    mockDeletePdf.mockImplementation(async () => {
      order.push('storage');
    });
    mockFileDelete.mockImplementation(async () => {
      order.push('row');
      return { id: 'file-1' };
    });
    mockFileFindUnique.mockResolvedValue({
      id: 'file-1',
      storagePath: 'medical/file-1/doc.pdf',
      previewStoragePath: null,
    });

    const result = await deleteMedicalFile('file-1');

    expect(result).toEqual({ status: 'deleted', fileId: 'file-1' });
    expect(order).toEqual(['storage', 'row']);
  });

  it('deletes every object when there is a preview', async () => {
    mockFileFindUnique.mockResolvedValue({
      id: 'file-1',
      storagePath: 'medical/file-1/doc.pdf',
      previewStoragePath: 'medical/file-1/preview.pdf',
    });

    await deleteMedicalFile('file-1');

    expect(mockDeletePdf).toHaveBeenCalledTimes(2);
    expect(mockDeletePdf).toHaveBeenCalledWith('medical/file-1/doc.pdf');
    expect(mockDeletePdf).toHaveBeenCalledWith('medical/file-1/preview.pdf');
  });

  it('keeps the row when the storage deletion fails', async () => {
    mockDeletePdf.mockRejectedValue(new Error('storage down'));
    mockFileFindUnique.mockResolvedValue({
      id: 'file-1',
      storagePath: 'medical/file-1/doc.pdf',
      previewStoragePath: null,
    });

    const result = await deleteMedicalFile('file-1');

    // A surviving row is recoverable; a deleted row with a live object is an
    // invisible orphan.
    expect(result.status).toBe('storage-failed');
    expect(mockFileDelete).not.toHaveBeenCalled();
  });

  it('logs a DeletionFailed marker when the storage deletion fails', async () => {
    mockDeletePdf.mockRejectedValue(new Error('storage down'));
    mockFileFindUnique.mockResolvedValue({
      id: 'file-1',
      storagePath: 'medical/file-1/doc.pdf',
      previewStoragePath: null,
    });

    await deleteMedicalFile('file-1');

    expect(mockLogError).toHaveBeenCalledTimes(1);
    expect(mockLogError.mock.calls[0][0].errorName).toBe('DeletionFailed');
  });

  it('reports incomplete when the object is gone but the row deletion fails', async () => {
    mockFileDelete.mockRejectedValue(new Error('row delete failed'));
    mockFileFindUnique.mockResolvedValue({
      id: 'file-1',
      storagePath: 'medical/file-1/doc.pdf',
      previewStoragePath: null,
    });

    const result = await deleteMedicalFile('file-1');

    expect(result.status).toBe('incomplete');
    expect(mockLogError.mock.calls[0][0].errorName).toBe('DeletionIncomplete');
  });

  it('reports not-found for an unknown file', async () => {
    mockFileFindUnique.mockResolvedValue(null);

    expect((await deleteMedicalFile('nope')).status).toBe('not-found');
    expect(mockDeletePdf).not.toHaveBeenCalled();
  });
});

describe('sweepDataType', () => {
  it('skips a data type with no policy', async () => {
    mockPolicyFindUnique.mockResolvedValue({ retentionDays: null });

    const result = await sweepDataType(RetentionDataType.AUDIT_LOG);

    expect(result.skipped).toBe(true);
    expect(mockAuditDeleteMany).not.toHaveBeenCalled();
  });

  it('deletes the access logs older than the cutoff', async () => {
    mockAccessDeleteMany.mockResolvedValue({ count: 7 });

    const result = await sweepDataType(RetentionDataType.MEDICAL_FILE_ACCESS_LOG);

    expect(result.deleted).toBe(7);
    const where = mockAccessDeleteMany.mock.calls[0][0].where;
    expect(where.viewedAt.lt).toBeInstanceOf(Date);
  });

  it('only deletes delivered outbox rows', async () => {
    mockOutboxDeleteMany.mockResolvedValue({ count: 2 });

    await sweepDataType(RetentionDataType.NOTIFICATION_OUTBOX);

    const where = mockOutboxDeleteMany.mock.calls[0][0].where;
    expect(where.status).toBe('SENT');
  });

  it('never sweeps a medical file', async () => {
    const result = await sweepDataType(RetentionDataType.MEDICAL_FILE);

    expect(result.skipped).toBe(true);
    expect(result.deleted).toBe(0);
  });

  it('keeps sweeping a medical file even when a policy sets a number of days', async () => {
    mockPolicyFindUnique.mockResolvedValue({ retentionDays: 30 });

    const result = await sweepDataType(RetentionDataType.MEDICAL_FILE);

    // The decision to delete a patient's medical file is a human one.
    expect(result.skipped).toBe(true);
  });
});

describe('runRetentionSweep', () => {
  it('continues past a failing data type', async () => {
    mockPolicyFindMany.mockResolvedValue([
      { dataType: RetentionDataType.AUDIT_LOG },
      { dataType: RetentionDataType.RATE_LIMIT_BUCKET },
    ]);
    mockAuditDeleteMany.mockRejectedValue(new Error('down'));
    mockBucketDeleteMany.mockResolvedValue({ count: 3 });

    const results = await runRetentionSweep();

    expect(results).toHaveLength(2);
    expect(results[1].deleted).toBe(3);
    expect(mockLogError).toHaveBeenCalledTimes(1);
  });
});
