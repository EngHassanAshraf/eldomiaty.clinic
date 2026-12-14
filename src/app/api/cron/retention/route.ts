import { NextRequest, NextResponse } from 'next/server';
import { runRetentionSweep } from '@/lib/retention/retention';
import { logError } from '@/lib/log';

/**
 * The retention sweep's cron endpoint.
 *
 * **Authentication.** The endpoint requires `CRON_SECRET` in the
 * `Authorization: Bearer <secret>` header. The comparison is
 * **constant-time** — a timing side channel on the secret would let an
 * attacker recover it one byte at a time.
 *
 * The sweep never deletes a medical file. That is a human decision, made
 * through the admin API.
 */
function isAuthorized(req: NextRequest): boolean {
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

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const results = await runRetentionSweep();
    return NextResponse.json(results);
  } catch (e) {
    logError({
      route: '/api/cron/retention',
      method: 'POST',
      requestId: 'cron-retention',
      errorName: 'CronRunFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
    return NextResponse.json({ error: 'Sweep failed' }, { status: 500 });
  }
}

// Vercel Cron invokes GET.
export const GET = POST;
