import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { createSignedUrl } from '@/lib/storage/files';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { SIGNED_URL_TTL_FULL_ACCESS_SECONDS } from '@/lib/storage/signed-url-ttl';

/**
 * GET /api/admin/files/:id/open
 *
 * Mints a short-lived signed URL for an admin to open a medical file
 * (dashboard "open" action). Deliberately separate from
 * `/api/files/:id/full-access`: that route enforces the paid gate and
 * records a *patient* access-log row, neither of which applies to staff.
 * Admin opens are therefore **not** written to `MedicalFileAccessLog` —
 * that table answers "which patient viewed this", and mixing staff into
 * it would corrupt the answer. Audit logging, if wanted, belongs in
 * `AuditLog`; out of scope here.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    const file = await prisma.file.findUnique({
      where: { id },
      select: { storagePath: true },
    });
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const url = await createSignedUrl(file.storagePath, SIGNED_URL_TTL_FULL_ACCESS_SECONDS);
    return NextResponse.json({ url });
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
