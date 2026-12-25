import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { buildBuckets, applyRateLimit } from '@/lib/auth/rate-limit-guard';
import { logError } from '@/lib/log';

/**
 * POST /api/articles/:id/view — public view counter beacon.
 *
 * The detail page's client body fires this once on mount via
 * `navigator.sendBeacon`. Incrementing during the server render would
 * double-count (schema.prisma documents this), and crawlers must never
 * inflate the number, so:
 *
 * - Published articles only: a draft (or unknown id) is a quiet 404.
 * - Bot user agents are dropped before any work (200, no increment).
 * - Rate limited per IP (`article-view:ip`, 60/min) via the shared
 *   guard; over-limit beacons are dropped silently (200) — a counter
 *   must never become a user-visible error surface.
 * - The increment is a single atomic `increment`, so concurrent views
 *   cannot lose updates.
 *
 * Unauthenticated by design: views are public engagement signals, and
 * gating them behind auth would count almost nothing.
 */

const VIEW_LIMIT = 60;
const VIEW_WINDOW_SECONDS = 60;

const BOT_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|petalbot|ahrefsbot|semrushbot|mj12bot|dotbot|baiduspider|yandexbot|duckduckbot|sogou|exabot|ia_archiver|ccbot|gptbot|claudebot|perplexitybot|bytespider|dataforseo|zoominfo/i;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const userAgent = req.headers.get('user-agent') ?? '';
  if (BOT_PATTERN.test(userAgent)) {
    return NextResponse.json({ ok: true });
  }

  try {
    const buckets = buildBuckets(req, [], 'article-view:ip', VIEW_LIMIT, VIEW_WINDOW_SECONDS);
    const outcome = await applyRateLimit(req, buckets, '/api/articles/[id]/view');
    if (outcome.kind !== 'allow') {
      // Throttled or unavailable: drop silently. The counter is
      // best-effort telemetry, never a user-facing error.
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    // Rate limiting must not break the counter path either; the DB write
    // below is the only thing that matters here.
    logError({
      route: '/api/articles/[id]/view',
      method: 'POST',
      requestId: 'article-view',
      errorName: 'ArticleViewRateLimitFailed',
      stack: e instanceof Error ? e.stack : undefined,
    });
  }

  try {
    const result = await prisma.article.updateMany({
      where: { id, isPublished: true },
      data: { viewCount: { increment: 1 } },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    logError({
      route: '/api/articles/[id]/view',
      method: 'POST',
      requestId: 'article-view',
      errorName: 'ArticleViewIncrementFailed',
      code: id,
      stack: e instanceof Error ? e.stack : undefined,
    });
    return NextResponse.json({ ok: true });
  }
}
