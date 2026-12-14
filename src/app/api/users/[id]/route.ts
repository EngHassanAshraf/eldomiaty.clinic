import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { writeAuditInTransaction } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  emailVerified: true,
  phoneVerified: true,
  role: true,
  isPaid: true,
  isActive: true,
  createdAt: true,
} as const;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
    if (!user) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json(user);
  } catch (e) {
    return handleRouteError(e, 'Failed to load user');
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

    const hasIsPaid = typeof body.isPaid === 'boolean';
    const hasIsActive = typeof body.isActive === 'boolean';
    const hasEmailVerified = typeof body.emailVerified === 'boolean';
    if (!hasIsPaid && !hasIsActive && !hasEmailVerified) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    if (hasIsActive && body.isActive === false && id === admin.userId) {
      return NextResponse.json({ error: 'cannot-deactivate-self' }, { status: 400 });
    }

    // Deactivating an account is a Class A (atomic) change: an account
    // disabled without a record is the same class of failure as a password
    // change without a record. The audit row is written **inside** the
    // transaction, so a failure rolls the deactivation back.
    const updated = await prisma.$transaction(async (tx) => {
      if (hasIsActive && body.isActive === false) {
        await writeAuditInTransaction(tx, {
          userId: admin.userId,
          action: AUDIT_ACTIONS.USER_DEACTIVATED,
          entityType: 'User',
          entityId: id,
          metadata: { isActive: false },
          ipAddress: getClientIp(req),
        });
      } else if (hasIsActive && body.isActive === true) {
        await writeAuditInTransaction(tx, {
          userId: admin.userId,
          action: AUDIT_ACTIONS.USER_ACTIVATED,
          entityType: 'User',
          entityId: id,
          metadata: { isActive: true },
          ipAddress: getClientIp(req),
        });
      }

      if (hasIsPaid) {
        await writeAuditInTransaction(tx, {
          userId: admin.userId,
          action: AUDIT_ACTIONS.USER_IS_PAID_SET,
          entityType: 'User',
          entityId: id,
          metadata: { isPaid: body.isPaid === true },
          ipAddress: getClientIp(req),
        });
      }

      // An admin can mark an address as verified by hand — for a patient
      // who cannot receive the mail, or for one who has already proven
      // ownership at the clinic. The override is recorded.
      if (hasEmailVerified && body.emailVerified === true && !existing.emailVerified) {
        await writeAuditInTransaction(tx, {
          userId: admin.userId,
          action: AUDIT_ACTIONS.USER_EMAIL_VERIFIED_SET,
          entityType: 'User',
          entityId: id,
          metadata: { emailVerified: true, source: 'admin_override' },
          ipAddress: getClientIp(req),
        });
      }

      const row = await tx.user.update({
        where: { id },
        data: {
          ...(hasIsPaid ? { isPaid: body.isPaid as boolean } : {}),
          ...(hasIsActive ? { isActive: body.isActive as boolean } : {}),
          ...(hasEmailVerified ? { emailVerified: body.emailVerified as boolean } : {}),
        },
        select: userSelect,
      });

      if (hasIsActive && body.isActive === false) {
        // A deactivated account's sessions must not survive.
        await tx.userSession.deleteMany({ where: { userId: id } });
      }

      return row;
    });

    return NextResponse.json(updated);
  } catch (e) {
    return handleRouteError(e, 'Update failed', 400);
  }
}
