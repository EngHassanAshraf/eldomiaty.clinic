import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { apiFetch } from '../client';

const originalUrl = process.env.NEXT_PUBLIC_APP_URL;

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL;
});

afterEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = originalUrl;
});

describe('apiFetch server guard', () => {
  it('throws a clear error naming NEXT_PUBLIC_APP_URL on the server without it', async () => {
    // vitest node environment: typeof window === 'undefined'
    await expect(apiFetch('/settings')).rejects.toThrow(/NEXT_PUBLIC_APP_URL/);
  });
});
