import { NextRequest } from 'next/server';

/**
 * Whether a cron request is authorized with `CRON_SECRET` as a Bearer token.
 *
 * The comparison is constant-time — a timing side channel on the secret
 * would let an attacker recover it one byte at a time.
 */
export function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = req.headers.get('authorization');
  if (!header) return false;

  const provided = header.replace(/^Bearer\s+/i, '');
  if (provided.length !== secret.length) return false;

  let diff = 0;
  for (let i = 0; i < secret.length; i += 1) {
    diff |= secret.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}
