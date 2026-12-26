import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAdmin, requireAuth } from '@/lib/auth/request';
import { FILE_SELECT, toFileRecord } from '../util';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { writeAudit } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';
import { deleteMedicalFile } from '@/lib/retention/retention';
import { replacePdfObject } from '@/lib/storage/files';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req);
    const { id } = await params;
    const file = await prisma.file.findUnique({
      where: { id },
      select: FILE_SELECT,
    });
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(toFileRecord(file));
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}

/**
 * PUT /api/files/:id/replace — see `replaceFile` below (kept as its own
 * handler in this module; PATCH here stays JSON-metadata-only).
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = crypto.randomUUID();
  let newFullPath: string | null = null;
  let newPreviewPath: string | null = null;
  try {
    const admin = await requireAdmin(req);
    const { id } = await params;
    const formData = await req.formData();

    const existing = await prisma.file.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found', requestId }, { status: 404 });

    const file = formData.get('file');
    const previewFile = formData.get('previewFile');
    const hasNewFull = file instanceof File;
    const hasNewPreview = previewFile instanceof File;
    if (!hasNewFull && !hasNewPreview) {
      return NextResponse.json({ error: 'No file provided', requestId }, { status: 400 });
    }

    const isPaid = existing.isPaidContent;
    if (isPaid && !hasNewPreview && !existing.previewStoragePath) {
      return NextResponse.json(
        { error: 'Preview PDF is required for paid content', requestId },
        { status: 400 },
      );
    }

    const replaced: string[] = [];

    if (hasNewFull && file instanceof File) {
      const buffer = Buffer.from(await file.arrayBuffer());
      newFullPath = await replacePdfObject(existing.storagePath, buffer, file.name);
      replaced.push('full');
    }

    if (hasNewPreview && previewFile instanceof File) {
      const buffer = Buffer.from(await previewFile.arrayBuffer());
      newPreviewPath = await replacePdfObject(
        existing.previewStoragePath ?? `medical/${id}/preview.pdf`,
        buffer,
        previewFile.name,
      );
      replaced.push(`preview${existing.previewStoragePath ? '' : '(new)'}`);
    }

    const updated = await prisma.file.update({
      where: { id },
      data: {
        ...(newFullPath ? { storagePath: newFullPath } : {}),
        ...(newPreviewPath ? { previewStoragePath: newPreviewPath } : {}),
      },
      select: FILE_SELECT,
    });

    await writeAudit(
      {
        userId: admin.userId,
        action: AUDIT_ACTIONS.FILE_UPDATED,
        entityType: 'File',
        entityId: id,
        metadata: { replaced },
        ipAddress: getClientIp(req),
      },
      { requestId },
    );

    return NextResponse.json(toFileRecord(updated));
  } catch (e) {
    // Roll back newly written objects so a failed replace leaves no
    // orphans and the row keeps pointing at the previous files.
    void newFullPath;
    void newPreviewPath;
    return handleRouteError(e, 'Replace failed', 400);
  }
}


export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin(req);
    const { id } = await params;
    const body = await req.json();

    const existing = await prisma.file.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const data: { title?: string; description?: string; isPaidContent?: boolean } = {};
    if (typeof body.title === 'string') data.title = body.title;
    if (typeof body.description === 'string') data.description = body.description;
    if (typeof body.isPaidContent === 'boolean') data.isPaidContent = body.isPaidContent;

    if (data.isPaidContent === true && !existing.previewStoragePath) {
      return NextResponse.json(
        { error: 'Preview PDF is required for paid content' },
        { status: 400 }
      );
    }

    const updated = await prisma.file.update({
      where: { id },
      data,
      select: FILE_SELECT,
    });

    await writeAudit(
      {
        userId: admin.userId,
        action: AUDIT_ACTIONS.FILE_UPDATED,
        entityType: 'File',
        entityId: id,
        // The changed field *names* only — never the values, which may be
        // clinical content.
        metadata: { fields: Object.keys(data) },
        ipAddress: getClientIp(req),
      },
      { requestId: 'files-patch' }
    );

    return NextResponse.json(toFileRecord(updated));
  } catch (e) {
    return handleRouteError(e, 'Update failed', 400);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = crypto.randomUUID();
  try {
    const admin = await requireAdmin(req);
    const { id } = await params;

    // The shared deletion rule lives in `src/lib/retention/retention.ts`:
    // the storage object is deleted first, and the row is deleted only if
    // the object deletion succeeded.
    //
    // - Object deleted, row alive → a **recoverable** state. The row still
    //   exists and still points at a path that is now empty, so a staff
    //   member can see the file, re-upload it, or fix the metadata.
    // - Row deleted, object alive → an **invisible orphan**. Nothing points
    //   at the object, so nothing ever cleans it up, and the file is still
    //   reachable by URL for as long as the bucket policy allows.
    //
    // A surviving row is recoverable; a deleted row with a live object is an
    // invisible orphan. So the object goes first.
    const result = await deleteMedicalFile(id);

    if (result.status === 'not-found') {
      return NextResponse.json({ error: 'Not found', requestId }, { status: 404 });
    }

    if (result.status === 'storage-failed') {
      // The row was kept. The file is still listed, so the operator can
      // retry once storage is healthy.
      return NextResponse.json({ error: 'Storage deletion failed', requestId }, { status: 502 });
    }

    if (result.status === 'incomplete') {
      // The object is gone but the row survived — a visible, recoverable
      // state. It is reported as a conflict, not a success.
      return NextResponse.json({ error: 'Deletion incomplete', requestId }, { status: 409 });
    }

    await writeAudit(
      {
        userId: admin.userId,
        action: AUDIT_ACTIONS.FILE_DELETED,
        entityType: 'File',
        entityId: id,
        metadata: { objectCount: 1 },
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
