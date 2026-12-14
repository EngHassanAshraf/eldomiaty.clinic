import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCreate, mockQueryRaw, mockExecuteRaw } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockQueryRaw: vi.fn(),
  mockExecuteRaw: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    notificationOutbox: { create: mockCreate },
    $queryRaw: mockQueryRaw,
    $executeRaw: mockExecuteRaw,
  },
}));

import {
  businessEventKey,
  claimOutboxRow,
  decryptOutboxPayload,
  enqueueNotification,
  failOutboxRow,
  oneTimeLinkKey,
  reclaimStaleSendingRows,
  releaseOutboxRow,
} from '../outbox';
import { decryptPayload, encryptPayload } from '../crypto';

const KEY = Buffer.alloc(32, 7).toString('base64');

beforeEach(() => {
  mockCreate.mockReset();
  mockQueryRaw.mockReset();
  mockExecuteRaw.mockReset();
  process.env.NOTIFICATION_ENCRYPTION_KEY = KEY;
});

describe('idempotency keys', () => {
  it('builds a business-decision key from the entity id', () => {
    expect(businessEventKey('PAYMENT_APPROVED', 'req-1')).toBe('evt:PAYMENT_APPROVED:req-1');
  });

  it('builds a one-time-link key from the token id', () => {
    expect(oneTimeLinkKey('PASSWORD_RESET', 'tok-1')).toBe('evt:PASSWORD_RESET:tok-1');
  });

  it('produces different keys for two different token ids', () => {
    expect(oneTimeLinkKey('EMAIL_VERIFICATION', 'tok-1')).not.toBe(
      oneTimeLinkKey('EMAIL_VERIFICATION', 'tok-2')
    );
  });

  it('produces the same key for the same token id', () => {
    expect(oneTimeLinkKey('EMAIL_VERIFICATION', 'tok-1')).toBe(
      oneTimeLinkKey('EMAIL_VERIFICATION', 'tok-1')
    );
  });
});

describe('enqueueNotification', () => {
  const tx = { notificationOutbox: { create: mockCreate } } as never;

  beforeEach(() => {
    mockCreate.mockResolvedValue({
      id: 'outbox-1',
      eventType: 'PAYMENT_APPROVED',
      recipientUserId: 'user-1',
      locale: 'ar',
      status: 'PENDING',
    });
  });

  it('stores the rendered message, encrypted', async () => {
    await enqueueNotification(tx, {
      eventType: 'PAYMENT_APPROVED',
      recipientUserId: 'user-1',
      locale: 'ar',
      idempotencyKey: 'evt:PAYMENT_APPROVED:req-1',
      subject: 'Payment approved',
      html: '<p>Approved</p>',
      text: 'Approved',
    });

    const data = mockCreate.mock.calls[0][0].data;
    expect(data.bodyHtml).not.toContain('Approved');
    expect(data.bodyText).not.toContain('Approved');
    expect(data.payloadIv).toEqual(expect.any(String));
    expect(data.payloadAuthTag).toEqual(expect.any(String));
  });

  it('does not store the recipient address', async () => {
    await enqueueNotification(tx, {
      eventType: 'PAYMENT_APPROVED',
      recipientUserId: 'user-1',
      locale: 'ar',
      idempotencyKey: 'evt:PAYMENT_APPROVED:req-1',
      subject: 'Payment approved',
      html: '<p>Approved</p>',
      text: 'Approved',
    });

    const data = mockCreate.mock.calls[0][0].data;
    expect(JSON.stringify(data)).not.toContain('@');
    expect(data.recipientUserId).toBe('user-1');
  });

  it('keeps the subject in the clear so the admin list can show it', async () => {
    await enqueueNotification(tx, {
      eventType: 'PAYMENT_APPROVED',
      recipientUserId: 'user-1',
      locale: 'ar',
      idempotencyKey: 'evt:PAYMENT_APPROVED:req-1',
      subject: 'Payment approved',
      html: '<p>Approved</p>',
      text: 'Approved',
    });

    expect(mockCreate.mock.calls[0][0].data.subject).toBe('Payment approved');
  });

  it('propagates an enqueue failure so the business transaction aborts', async () => {
    mockCreate.mockRejectedValue(new Error('db down'));

    await expect(
      enqueueNotification(tx, {
        eventType: 'PAYMENT_APPROVED',
        recipientUserId: 'user-1',
        locale: 'ar',
        idempotencyKey: 'evt:PAYMENT_APPROVED:req-1',
        subject: 's',
        html: 'h',
        text: 't',
      })
    ).rejects.toThrow('db down');
  });
});

describe('exclusive claim', () => {
  it('returns the row when the claim succeeds', async () => {
    mockQueryRaw.mockResolvedValue([{ id: 'outbox-1', status: 'SENDING' }]);

    const row = await claimOutboxRow('outbox-1');

    expect(row).not.toBeNull();
    expect(row!.id).toBe('outbox-1');
  });

  it('returns null when the claim is lost', async () => {
    mockQueryRaw.mockResolvedValue([]);

    expect(await claimOutboxRow('outbox-1')).toBeNull();
  });

  it('claims only rows that are PENDING', async () => {
    mockQueryRaw.mockResolvedValue([{ id: 'outbox-1' }]);
    await claimOutboxRow('outbox-1');

    const [strings] = mockQueryRaw.mock.calls[0];
    const statement = strings.join('?');
    expect(statement).toContain("status = 'PENDING'");
    expect(statement).toContain("status = 'SENDING'");
  });

  it('passes the id as a bound parameter, not as interpolated SQL', async () => {
    mockQueryRaw.mockResolvedValue([]);
    await claimOutboxRow("outbox-1'; DROP TABLE users; --");

    const [strings, ...values] = mockQueryRaw.mock.calls[0];
    expect(strings.join('?')).not.toContain('DROP TABLE');
    expect(values[0]).toBe("outbox-1'; DROP TABLE users; --");
  });
});

describe('release and reclaim', () => {
  it('releases only rows that are SENDING', async () => {
    mockQueryRaw.mockResolvedValue([{ id: 'outbox-1' }]);

    const affected = await releaseOutboxRow('outbox-1', 'boom', new Date());

    expect(affected).toBe(1);
    const [strings] = mockQueryRaw.mock.calls[0];
    expect(strings.join('?')).toContain("status = 'SENDING'");
  });

  it('affects zero rows when the row is no longer SENDING', async () => {
    mockQueryRaw.mockResolvedValue([]);

    expect(await releaseOutboxRow('outbox-1', 'boom', new Date())).toBe(0);
  });

  it('fails only rows that are SENDING', async () => {
    mockQueryRaw.mockResolvedValue([{ id: 'outbox-1' }]);

    expect(await failOutboxRow('outbox-1', 'token_expired')).toBe(1);
    const [strings] = mockQueryRaw.mock.calls[0];
    expect(strings.join('?')).toContain("status = 'FAILED'");
  });

  it('reclaims only stale SENDING rows', async () => {
    mockQueryRaw.mockResolvedValue([{ id: 'outbox-1' }, { id: 'outbox-2' }]);

    expect(await reclaimStaleSendingRows(new Date())).toBe(2);
    const [strings] = mockQueryRaw.mock.calls[0];
    const statement = strings.join('?');
    expect(statement).toContain("status = 'SENDING'");
    expect(statement).toContain('updated_at <');
  });
});

describe('payload encryption', () => {
  it('round-trips a payload', () => {
    const encrypted = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    expect(decryptPayload(encrypted, 'outbox-1', 'EVENT', 'user-1')).toBe('hello');
  });

  it('throws when the encryption key is missing', () => {
    delete process.env.NOTIFICATION_ENCRYPTION_KEY;
    expect(() => encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1')).toThrow(
      /NOTIFICATION_ENCRYPTION_KEY is missing/
    );
  });

  it('throws when the encryption key has the wrong length', () => {
    process.env.NOTIFICATION_ENCRYPTION_KEY = Buffer.alloc(16).toString('base64');
    expect(() => encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1')).toThrow(
      /must decode to exactly 32 bytes/
    );
  });

  it('fails to decrypt a ciphertext moved to another row', () => {
    const encrypted = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    expect(() => decryptPayload(encrypted, 'outbox-2', 'EVENT', 'user-1')).toThrow();
  });

  it('fails to decrypt a ciphertext replayed under a different recipient', () => {
    const encrypted = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    expect(() => decryptPayload(encrypted, 'outbox-1', 'EVENT', 'user-2')).toThrow();
  });

  it('fails to decrypt a tampered ciphertext', () => {
    const encrypted = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    const bytes = Buffer.from(encrypted.ciphertext, 'base64');
    bytes[0] = bytes[0] ^ 0xff;
    expect(() =>
      decryptPayload({ ...encrypted, ciphertext: bytes.toString('base64') }, 'outbox-1', 'EVENT', 'user-1')
    ).toThrow();
  });

  it('uses a fresh IV each time', () => {
    const a = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    const b = encryptPayload('hello', 'outbox-1', 'EVENT', 'user-1');
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });
});

describe('decryptOutboxPayload', () => {
  it('decrypts a claimed row back to the rendered message', () => {
    const id = 'outbox-1';
    const encrypted = encryptPayload(
      JSON.stringify({ html: '<p>Hi</p>', text: 'Hi' }),
      id,
      'EVENT',
      'user-1'
    );

    const row = {
      id,
      eventType: 'EVENT',
      entityId: null,
      recipientUserId: 'user-1',
      locale: 'ar',
      status: 'SENDING' as const,
      attempts: 1,
      nextAttemptAt: new Date(),
      lastError: null,
      subject: 's',
      bodyHtml: encrypted.ciphertext,
      bodyText: '',
      payloadIv: encrypted.iv,
      payloadAuthTag: encrypted.authTag,
    };

    expect(decryptOutboxPayload(row)).toEqual({ html: '<p>Hi</p>', text: 'Hi' });
  });

  it('throws when the payload has been nulled out', () => {
    const row = {
      id: 'outbox-1',
      eventType: 'EVENT',
      entityId: null,
      recipientUserId: 'user-1',
      locale: 'ar',
      status: 'SENT' as const,
      attempts: 1,
      nextAttemptAt: new Date(),
      lastError: null,
      subject: 's',
      bodyHtml: '',
      bodyText: '',
      payloadIv: null,
      payloadAuthTag: null,
    };

    expect(() => decryptOutboxPayload(row)).toThrow(/no payload to decrypt/);
  });
});
