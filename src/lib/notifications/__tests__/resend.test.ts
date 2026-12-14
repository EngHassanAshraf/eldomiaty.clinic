import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSend } = vi.hoisted(() => ({
  mockSend: vi.fn(),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mockSend };
  },
}));

import { classifyProviderError, isProviderConfigured, sendEmail } from '../resend';

beforeEach(() => {
  mockSend.mockReset();
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.RESEND_FROM_EMAIL = 'clinic@example.com';
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM_EMAIL;
  vi.resetModules();
});

describe('classifyProviderError', () => {
  it('treats 429 as retryable', () => {
    expect(classifyProviderError(429).retryable).toBe(true);
  });

  it('treats 5xx as retryable', () => {
    expect(classifyProviderError(500).retryable).toBe(true);
    expect(classifyProviderError(503).retryable).toBe(true);
  });

  it('treats 400, 401 and 403 as not retryable', () => {
    expect(classifyProviderError(400).retryable).toBe(false);
    expect(classifyProviderError(401).retryable).toBe(false);
    expect(classifyProviderError(403).retryable).toBe(false);
  });

  it('treats a 409 idempotency conflict as NOT retryable', () => {
    // A 409 means the payload changed under the same key — a bug, not a
    // transient condition. Retrying will fail identically.
    expect(classifyProviderError(409).retryable).toBe(false);
  });
});

describe('sendEmail', () => {
  it('reports not-configured when there is no API key', async () => {
    delete process.env.RESEND_API_KEY;

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-1',
    });

    expect(result).toEqual({ ok: false, error: 'not-configured' });
  });

  it('reports not-configured when there is no from address', async () => {
    delete process.env.RESEND_FROM_EMAIL;

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-1',
    });

    expect(result).toEqual({ ok: false, error: 'not-configured' });
  });

  it('sends with the idempotency key forwarded unchanged', async () => {
    mockSend.mockResolvedValue({ data: { id: 'msg-1' }, error: null });

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.ok).toBe(true);
    expect(result.messageId).toBe('msg-1');

    const [payload, options] = mockSend.mock.calls[0];
    expect(options.idempotencyKey).toBe('outbox-row-abc');
    expect(payload.to).toBe('patient@example.com');
    expect(payload.from).toBe('clinic@example.com');
  });

  it('surfaces a 409 as non-retryable', async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { statusCode: 409, name: 'validation_error', message: 'conflict' },
    });

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.ok).toBe(false);
    expect(result.retryable).toBe(false);
    expect(result.error).toContain('409');
  });

  it('surfaces a 500 as retryable', async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { statusCode: 500, name: 'internal_error', message: 'boom' },
    });

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.ok).toBe(false);
    expect(result.retryable).toBe(true);
  });

  it('never throws when the provider rejects', async () => {
    mockSend.mockRejectedValue(new Error('network down'));

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.ok).toBe(false);
    expect(result.retryable).toBe(true);
  });

  it('never throws when the provider throws a non-Error', async () => {
    mockSend.mockRejectedValue('a string rejection');

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.ok).toBe(false);
  });

  it('does not include the recipient address in the error marker', async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { statusCode: 500, name: 'internal_error', message: 'boom' },
    });

    const result = await sendEmail({
      to: 'patient@example.com',
      subject: 's',
      html: 'h',
      text: 't',
      idempotencyKey: 'outbox-row-abc',
    });

    expect(result.error).not.toContain('patient@example.com');
  });
});

describe('isProviderConfigured', () => {
  it('is true when both variables are set', () => {
    expect(isProviderConfigured()).toBe(true);
  });

  it('is false when the API key is missing', () => {
    delete process.env.RESEND_API_KEY;
    expect(isProviderConfigured()).toBe(false);
  });
});
