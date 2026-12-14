import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockAuditCreate, mockAuditCreateMany, mockTransaction, mockLogError } = vi.hoisted(() => ({
  mockAuditCreate: vi.fn(),
  mockAuditCreateMany: vi.fn(),
  mockTransaction: vi.fn(),
  mockLogError: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    auditLog: { create: mockAuditCreate, createMany: mockAuditCreateMany },
    $transaction: mockTransaction,
  },
}));

vi.mock('@/lib/log', () => ({
  logError: mockLogError,
}));

import { writeAudit, writeAuditInTransaction, writeAuditMany } from '../log';
import { AUDIT_ACTIONS, AUDIT_CLASS, auditClassOf } from '../actions';

beforeEach(() => {
  mockAuditCreate.mockReset();
  mockAuditCreateMany.mockReset();
  mockTransaction.mockReset();
  mockLogError.mockReset();
  mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  mockAuditCreateMany.mockResolvedValue({ count: 1 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('audit vocabulary', () => {
  it('classifies a payment approval as atomic', () => {
    expect(auditClassOf(AUDIT_ACTIONS.PAYMENT_APPROVED)).toBe(AUDIT_CLASS.ATOMIC);
  });

  it('classifies a password reset completion as atomic', () => {
    expect(auditClassOf(AUDIT_ACTIONS.AUTH_PASSWORD_RESET_COMPLETED)).toBe(
      AUDIT_CLASS.ATOMIC
    );
  });

  it('classifies a deactivation as atomic', () => {
    expect(auditClassOf(AUDIT_ACTIONS.USER_DEACTIVATED)).toBe(AUDIT_CLASS.ATOMIC);
  });

  it('classifies a settings update as best-effort', () => {
    expect(auditClassOf(AUDIT_ACTIONS.SETTINGS_UPDATED)).toBe(AUDIT_CLASS.BEST_EFFORT);
  });

  it('gives every action a class', () => {
    for (const action of Object.values(AUDIT_ACTIONS)) {
      expect(auditClassOf(action)).toMatch(/^(atomic|best-effort|not-audited)$/);
    }
  });

  it('keeps every action name within the 64-character column', () => {
    for (const action of Object.values(AUDIT_ACTIONS)) {
      expect(action.length).toBeLessThanOrEqual(64);
    }
  });

  it('has no duplicate action names', () => {
    const values = Object.values(AUDIT_ACTIONS);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe('writeAudit', () => {
  it('writes the action, entity and metadata', async () => {
    await writeAudit({
      userId: 'user-1',
      action: AUDIT_ACTIONS.FILE_UPDATED,
      entityType: 'File',
      entityId: 'file-1',
      metadata: { fields: ['title'] },
      ipAddress: '203.0.113.5',
    });

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const data = mockAuditCreate.mock.calls[0][0].data;
    expect(data.action).toBe('FILE_UPDATED');
    expect(data.entityType).toBe('File');
    expect(data.entityId).toBe('file-1');
    expect(data.metadata).toEqual({ fields: ['title'] });
    expect(data.ipAddress).toBe('203.0.113.5');
  });

  it('swallows and logs a failure for a best-effort action', async () => {
    mockAuditCreate.mockRejectedValue(new Error('audit table down'));

    // Must not throw: the business operation has already committed.
    await expect(
      writeAudit({ action: AUDIT_ACTIONS.SETTINGS_UPDATED })
    ).resolves.toBeUndefined();

    expect(mockLogError).toHaveBeenCalledTimes(1);
    expect(mockLogError.mock.calls[0][0].errorName).toBe('AuditWriteFailed');
    expect(mockLogError.mock.calls[0][0].code).toBe('SETTINGS_UPDATED');
  });

  it('does not log a failure when the write succeeds', async () => {
    await writeAudit({ action: AUDIT_ACTIONS.SETTINGS_UPDATED });

    expect(mockLogError).not.toHaveBeenCalled();
  });

  it('routes to the transaction client when one is supplied', async () => {
    const tx = { auditLog: { create: mockAuditCreate } };

    await writeAudit(
      { action: AUDIT_ACTIONS.PAYMENT_APPROVED },
      { tx: tx as never }
    );

    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    expect(mockAuditCreate.mock.calls[0][0].data.action).toBe('PAYMENT_APPROVED');
  });
});

describe('writeAuditInTransaction', () => {
  it('propagates a failure so the transaction rolls back', async () => {
    mockAuditCreate.mockRejectedValue(new Error('audit table down'));

    const tx = { auditLog: { create: mockAuditCreate } };

    // The Class A contract: the failure must NOT be swallowed.
    await expect(
      writeAuditInTransaction(tx as never, { action: AUDIT_ACTIONS.PAYMENT_APPROVED })
    ).rejects.toThrow('audit table down');

    expect(mockLogError).not.toHaveBeenCalled();
  });

  it('does not log, because the failure propagates', async () => {
    mockAuditCreate.mockRejectedValue(new Error('audit table down'));

    const tx = { auditLog: { create: mockAuditCreate } };

    await writeAuditInTransaction(tx as never, { action: AUDIT_ACTIONS.PAYMENT_APPROVED }).catch(
      () => {}
    );

    expect(mockLogError).not.toHaveBeenCalled();
  });
});

describe('writeAuditMany', () => {
  it('writes every row in one call', async () => {
    await writeAuditMany([
      { action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCEEDED },
      { action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED },
    ]);

    expect(mockAuditCreateMany).toHaveBeenCalledTimes(1);
    expect(mockAuditCreateMany.mock.calls[0][0].data).toHaveLength(2);
  });

  it('does nothing for an empty list', async () => {
    await writeAuditMany([]);

    expect(mockAuditCreateMany).not.toHaveBeenCalled();
  });

  it('swallows and logs a failure', async () => {
    mockAuditCreateMany.mockRejectedValue(new Error('down'));

    await expect(
      writeAuditMany([{ action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED }])
    ).resolves.toBeUndefined();

    expect(mockLogError).toHaveBeenCalledTimes(1);
  });
});
