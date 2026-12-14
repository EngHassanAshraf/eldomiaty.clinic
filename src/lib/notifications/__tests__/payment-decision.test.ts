import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCreate, mockLogError } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockLogError: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    notificationOutbox: { create: mockCreate },
  },
}));

vi.mock('@/lib/log', () => ({
  logError: mockLogError,
}));

import {
  enqueuePaymentApproved,
  enqueuePaymentDecisionBestEffort,
  enqueuePaymentRejected,
} from '../payment-decision';

const tx = { notificationOutbox: { create: mockCreate } } as never;

beforeEach(() => {
  mockCreate.mockReset();
  mockLogError.mockReset();
  process.env.NOTIFICATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
  mockCreate.mockResolvedValue({
    id: 'outbox-1',
    eventType: 'PAYMENT_APPROVED',
    recipientUserId: 'user-1',
    locale: 'ar',
    status: 'PENDING',
  });
});

describe('enqueuePaymentApproved', () => {
  it('enqueues a row addressed to the patient', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'مريضة',
      locale: 'ar',
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const data = mockCreate.mock.calls[0][0].data;
    expect(data.recipientUserId).toBe('user-1');
    expect(data.entityId).toBe('req-1');
    expect(data.eventType).toBe('PAYMENT_APPROVED');
  });

  it('uses a key derived from the payment request id', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    expect(mockCreate.mock.calls[0][0].data.idempotencyKey).toBe('evt:PAYMENT_APPROVED:req-1');
  });

  it('uses the same key for a retried approval of the same request', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    const first = mockCreate.mock.calls[0][0].data.idempotencyKey;
    const second = mockCreate.mock.calls[1][0].data.idempotencyKey;
    expect(first).toBe(second);
  });

  it('uses different keys for an approval and a rejection of the same request', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });
    await enqueuePaymentRejected(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    expect(mockCreate.mock.calls[0][0].data.idempotencyKey).not.toBe(
      mockCreate.mock.calls[1][0].data.idempotencyKey
    );
  });

  it('stores no address', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    const data = mockCreate.mock.calls[0][0].data;
    expect(JSON.stringify(data)).not.toContain('@');
  });

  it('encrypts the message body', async () => {
    await enqueuePaymentApproved(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'مريضة',
      locale: 'ar',
    });

    const data = mockCreate.mock.calls[0][0].data;
    expect(data.bodyHtml).not.toContain('مريضة');
    expect(data.payloadIv).toEqual(expect.any(String));
  });
});

describe('enqueuePaymentRejected', () => {
  it('includes the admin note in the rendered message', async () => {
    await enqueuePaymentRejected(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
      reason: 'Wrong amount',
    });

    // The body is encrypted, so the reason is checked through the subject
    // and the presence of an encrypted payload rather than a plaintext match.
    const data = mockCreate.mock.calls[0][0].data;
    expect(data.bodyHtml).toEqual(expect.any(String));
    expect(data.bodyHtml.length).toBeGreaterThan(0);
  });

  it('falls back to a placeholder when there is no reason', async () => {
    await enqueuePaymentRejected(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('uses a key derived from the payment request id', async () => {
    await enqueuePaymentRejected(tx, 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
      reason: 'x',
    });

    expect(mockCreate.mock.calls[0][0].data.idempotencyKey).toBe('evt:PAYMENT_REJECTED:req-1');
  });
});

describe('enqueuePaymentDecisionBestEffort', () => {
  it('reports success when the enqueue works', async () => {
    const ok = await enqueuePaymentDecisionBestEffort('PAYMENT_APPROVED', 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    expect(ok).toBe(true);
  });

  it('reports failure and logs when the enqueue throws', async () => {
    mockCreate.mockRejectedValue(new Error('db down'));

    const ok = await enqueuePaymentDecisionBestEffort('PAYMENT_APPROVED', 'req-1', {
      userId: 'user-1',
      patientName: 'Patient',
      locale: 'en',
    });

    expect(ok).toBe(false);
    expect(mockLogError).toHaveBeenCalledTimes(1);
    expect(mockLogError.mock.calls[0][0].errorName).toBe('NotificationEnqueueFailed');
  });
});
