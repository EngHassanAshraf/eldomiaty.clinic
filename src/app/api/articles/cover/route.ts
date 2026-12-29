import { Role } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/request';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { HttpError } from '@/lib/api/http-error';
import {
  deleteArticleCover,
  isArticleCoverStoragePath,
  resolveArticleCoverUrl,
  uploadArticleCover,
  validateArticleCoverFile,
} from '@/lib/storage/article-covers';

/**
 * Article-cover upload endpoints (admin only).
 *
 * The browser never talks to Supabase directly: the secret-key storage
 * client stays server-side, and this handler is the only upload path.
 * POST accepts multipart `file` and returns the storage path (what the
 * article row stores) plus its resolved public URL (for the editor
 * preview). DELETE removes a previously uploaded object — used when the
 * editor replaces/removes a cover before the article is saved; a path
 * that is not one of ours (legacy URLs, traversal attempts) is refused.
 */

async function requireAdmin(req: NextRequest) {
  const user = await requireAuth(req);
  if (user.role !== Role.ADMIN) throw new HttpError(403, 'Forbidden');
  return user;
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);

    const formData = await req.formData().catch(() => null);
    const file = formData?.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Validation failed', fields: { coverImageUrl: 'file is required' } },
        { status: 400 },
      );
    }

    const invalid = validateArticleCoverFile(file);
    if (invalid) {
      return NextResponse.json(
        { error: 'Validation failed', fields: { coverImageUrl: invalid } },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const path = await uploadArticleCover(buffer, file.type);
    return NextResponse.json(
      { path, url: resolveArticleCoverUrl(path) },
      { status: 201 },
    );
  } catch (e) {
    return handleRouteError(e, 'Failed to upload article cover');
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin(req);

    const path = req.nextUrl.searchParams.get('path') ?? '';
    if (!isArticleCoverStoragePath(path)) {
      return NextResponse.json(
        { error: 'Validation failed', fields: { coverImageUrl: 'invalid cover path' } },
        { status: 400 },
      );
    }

    await deleteArticleCover(path);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return handleRouteError(e, 'Failed to delete article cover');
  }
}
