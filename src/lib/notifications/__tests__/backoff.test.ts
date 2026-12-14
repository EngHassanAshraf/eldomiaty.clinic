import { describe, expect, it } from 'vitest';
import {
  BACKOFF_SCHEDULE_MS,
  MAX_ATTEMPTS,
  backoffForAttempt,
  deliverEnqueuedBestEffort,
  nextAttemptAt,
  totalBackoffMs,
} from '../sender';

const PROVIDER_IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

describe('retry schedule', () => {
  it('is 5 m, 15 m, 1 h, 3 h, 6 h', () => {
    expect([...BACKOFF_SCHEDULE_MS]).toEqual([
      5 * 60_000,
      15 * 60_000,
      60 * 60_000,
      3 * 60 * 60_000,
      6 * 60 * 60_000,
    ]);
  });

  it('makes six attempts in total', () => {
    expect(MAX_ATTEMPTS).toBe(6);
  });

  it('puts the first attempt immediately', () => {
    expect(backoffForAttempt(1)).toBe(0);
  });

  it('places every attempt inside the provider 24-hour window', () => {
    expect(totalBackoffMs()).toBeLessThan(PROVIDER_IDEMPOTENCY_WINDOW_MS);
  });

  it('places the last attempt at +10 h 20 m', () => {
    // 5 m + 15 m + 1 h + 3 h + 6 h = 10 h 20 m
    expect(totalBackoffMs()).toBe((10 * 60 + 20) * 60_000);
  });

  it('leaves at least 13 hours of margin', () => {
    expect(PROVIDER_IDEMPOTENCY_WINDOW_MS - totalBackoffMs()).toBeGreaterThan(13 * 60 * 60_000);
  });

  it('never schedules an attempt beyond the budget', () => {
    const from = new Date('2026-01-01T00:00:00.000Z');

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const at = nextAttemptAt(attempt - 1, from);
      expect(at).not.toBeNull();
      expect(at!.getTime()).toBeLessThanOrEqual(
        from.getTime() + PROVIDER_IDEMPOTENCY_WINDOW_MS
      );
    }

    expect(nextAttemptAt(MAX_ATTEMPTS, from)).toBeNull();
  });

  it('accumulates the delays monotonically', () => {
    const delays = Array.from({ length: MAX_ATTEMPTS }, (_, i) => backoffForAttempt(i + 1));
    for (let i = 1; i < delays.length; i += 1) {
      expect(delays[i]).toBeGreaterThanOrEqual(delays[i - 1]);
    }
  });
});

describe('deliverEnqueuedBestEffort', () => {
  it('is a no-op without an outbox id', async () => {
    await expect(deliverEnqueuedBestEffort(null)).resolves.toBeNull();
    await expect(deliverEnqueuedBestEffort(undefined)).resolves.toBeNull();
    await expect(deliverEnqueuedBestEffort('')).resolves.toBeNull();
  });
});
