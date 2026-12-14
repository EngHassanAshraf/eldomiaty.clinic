import { NextRequest, NextResponse } from 'next/server';
import { runWorkerPass, DEFAULT_BATCH_SIZE } from '@/lib/notifications/worker';
import { logError } from '@/lib/log';

/**
 * The notification worker's cron endpoint.
 *
 * **Authentication.** The endpoint requires `CRON_SECRET` in the
 * `Authorization: Bearer <secret>` header. Vercel's cron service sets this
 * header automatically when `CRON_SECRET` is set in the project environment.
 *
 * The comparison is **constant-time** — a timing side channel on the secret
 * would let an attacker recover it one byte at a time.
 *
 * The endpoint is deliberately idempotent: running it twice does no harm,
 * because the exclusive claim means a row is only ever sent once.
 */

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = req.headers.get('authorization');
  if (!header) return false;

  const provided = header.replace(/^Bearer\s+/i, '');
  if (provided.length !== secret.length) return false;

  // Constant-time comparison.
  let diff = 0;
  for (let i = 0; i < secret.length; i += 1) {
    diff |= secret.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runWorkerPass(DEFAULT_BATCH_SIZE);
    return NextResponse.json(result);
  } catch (e) {
    logError({
      route: '/api/cron/notifications',
      method: 'POST',
      requestId: 'cron-notifications',
      errorName: 'CronRunFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return NextResponse.json({ error: 'Worker failed' }, { status: 500 });
  }
}

// Vercel Cron invokes GET.
export const GET = POST;
