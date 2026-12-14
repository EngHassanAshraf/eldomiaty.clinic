import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAuth } from '@/lib/auth/request';
import { createSignedUrl } from '@/lib/storage/files';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { SIGNED_URL_TTL_PREVIEW_SECONDS } from '@/lib/storage/signed-url-ttl';
import { recordFileAccess } from '@/lib/audit/access-log';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await requireAuth(req);
    const { id } = await params;
    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (!file.isPaidContent) {
      return NextResponse.json({ error: 'Preview not available for free content' }, { status: 400 });
    }
    if (!file.previewStoragePath) {
      return NextResponse.json({ error: 'Preview not available' }, { status: 404 });
    }

    const url = await createSignedUrl(file.previewStoragePath, SIGNED_URL_TTL_PREVIEW_SECONDS);

    // The access is recorded **after** the URL is minted, so the log counts
    // views that actually happened. A failed write must not break the view.
    await recordFileAccess(token.userId, id, 'preview');

    return NextResponse.json({ url });
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
