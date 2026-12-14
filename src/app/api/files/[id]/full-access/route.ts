import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAuth } from '@/lib/auth/request';
import { createSignedUrl } from '@/lib/storage/files';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { SIGNED_URL_TTL_FULL_ACCESS_SECONDS } from '@/lib/storage/signed-url-ttl';
import { recordFileAccess } from '@/lib/audit/access-log';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await requireAuth(req);
    const { id } = await params;
    const [file, dbUser] = await Promise.all([
      prisma.file.findUnique({ where: { id } }),
      prisma.user.findUnique({
        where: { id: token.userId },
        select: { isPaid: true },
      }),
    ]);
    if (!file || !dbUser) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (file.isPaidContent && !dbUser.isPaid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const url = await createSignedUrl(file.storagePath, SIGNED_URL_TTL_FULL_ACCESS_SECONDS);

    // The access is recorded **after** the URL is minted, so the log counts
    // views that actually happened. A failed write must not break the view.
    await recordFileAccess(token.userId, id, 'full-access');

    return NextResponse.json({ url });
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
