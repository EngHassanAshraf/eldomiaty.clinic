import { PaymentStatus } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { PAYMENT_REQUEST_SELECT, toPaymentRequestRecord } from '../../util';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { writeAuditInTransaction } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';
import { enqueuePaymentRejected } from '@/lib/notifications/payment-decision';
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

    // **Class A (atomic).** The rejection is a decision on a payment request,
    // so the audit row is written inside the same transaction as the status
    // change. A rejection with no record is a decision nobody can account for.
    let outboxId: string | null = null;
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.paymentRequest.update({
        where: { id },
        data: {
          status: PaymentStatus.REJECTED,
          reviewedAt: new Date(),
          reviewedByAdminId: admin.userId,
          adminNotes: adminNotes ?? null,
        },
        select: {
          ...PAYMENT_REQUEST_SELECT,
          user: { select: { email: true } },
        },
      });

      await writeAuditInTransaction(tx, {
        userId: admin.userId,
        action: AUDIT_ACTIONS.PAYMENT_REJECTED,
        entityType: 'PaymentRequest',
        entityId: id,
        // The status transition only — never the amount, the notes or the
        // patient's address.
        metadata: { previousStatus: existing.status, newStatus: PaymentStatus.REJECTED },
        ipAddress: getClientIp(req),
      });

      // The notification is enqueued in the **same transaction** as the
      // decision.
      outboxId = await enqueuePaymentRejected(tx, id, {
        userId: existing.userId,
        patientName: existing.user.name,
        locale: existing.user.locale,
        reason: adminNotes ?? existing.adminNotes ?? undefined,
      });

      return row;
    });

    await deliverEnqueuedBestEffort(outboxId);

    return NextResponse.json(toPaymentRequestRecord(updated));
  } catch (e) {
    return handleRouteError(e, 'Not found', 404);
  }
}
