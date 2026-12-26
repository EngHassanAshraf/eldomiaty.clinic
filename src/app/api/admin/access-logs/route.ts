import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/request';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { listRecentFileAccess } from '@/lib/audit/access-log';

/**
 * GET /api/admin/access-logs
 *
 * The medical file access log, newest first.
 *
 * Admin-only. The response contains the patient's name and the file title —
 * both are personal data — so the route is behind `requireAdmin`, and it is
 * not cached.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);

    const rawLimit = Number.parseInt(
      new URL(req.url).searchParams.get('limit') ?? '50',
      10
    );
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
    const fileId = new URL(req.url).searchParams.get('fileId') ?? undefined;

    const rows = await listRecentFileAccess(limit, fileId);

    return NextResponse.json(
      rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: row.user.name,
        fileId: row.fileId,
        fileTitle: row.file.title,
        viewedAt: row.viewedAt,
      })),
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return handleRouteError(e, 'Failed to load access logs');
  }
}
