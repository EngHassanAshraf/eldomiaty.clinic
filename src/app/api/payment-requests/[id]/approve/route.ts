import { PaymentStatus } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { PAYMENT_REQUEST_SELECT, toPaymentRequestRecord } from '../../util';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { writeAuditManyInTransaction } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';
import { enqueuePaymentApproved } from '@/lib/notifications/payment-decision';
import { deliverEnqueuedBestEffort } from '@/lib/notifications/sender';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin(req);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const adminNotes = typeof body.adminNotes === 'string' ? body.adminNotes : undefined;

    const existing = await prisma.paymentRequest.findUnique({
      where: { id },
      include: { user: { select: { id: true, name: true, locale: true } } },
    });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (existing.status !== PaymentStatus.PENDING) {
      return NextResponse.json({ error: 'Request is not pending' }, { status: 400 });
    }

    // **Class A (atomic).** An approval grants access to paid medical files.
    // An approval with no audit record is exactly the failure this class
    // exists to prevent, so the audit rows are written **inside** the same
    // transaction as the business change. If the audit write fails, the
    // approval is rolled back.
    let outboxId: string | null = null;
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.paymentRequest.update({
        where: { id },
        data: {
          status: PaymentStatus.APPROVED,
          reviewedAt: new Date(),
          reviewedByAdminId: admin.userId,
          adminNotes: adminNotes ?? existing.adminNotes,
        },
        select: {
          ...PAYMENT_REQUEST_SELECT,
          user: { select: { email: true } },
        },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: { isPaid: true },
      });

      await writeAuditManyInTransaction(tx, [
        {
          userId: admin.userId,
          action: AUDIT_ACTIONS.PAYMENT_APPROVED,
          entityType: 'PaymentRequest',
          entityId: id,
          // The status transition only — never the amount, the notes or the
          // patient's address.
          metadata: { previousStatus: existing.status, newStatus: PaymentStatus.APPROVED },
          ipAddress: getClientIp(req),
        },
        {
          userId: admin.userId,
          action: AUDIT_ACTIONS.USER_IS_PAID_SET,
          entityType: 'User',
          entityId: existing.userId,
          metadata: { isPaid: true, source: 'payment_request' },
          ipAddress: getClientIp(req),
        },
      ]);

      // The notification is enqueued in the **same transaction** as the
      // decision. A patient is never told their payment was approved unless
      // the approval actually committed.
      outboxId = await enqueuePaymentApproved(tx, id, {
        userId: existing.userId,
        patientName: existing.user.name,
        locale: existing.user.locale,
      });

      return row;
    });

    await deliverEnqueuedBestEffort(outboxId);

    return NextResponse.json(toPaymentRequestRecord(updated));
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
