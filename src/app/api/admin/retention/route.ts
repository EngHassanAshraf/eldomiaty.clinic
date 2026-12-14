import { NextRequest, NextResponse } from 'next/server';
import { RetentionDataType } from '@prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { handleRouteError } from '@/lib/api/handle-route-error';
import {
  listRetentionPolicies,
  updateRetentionPolicy,
  runRetentionSweep,
} from '@/lib/retention/retention';
import { writeAudit } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';
import { randomUUID } from 'node:crypto';

/**
 * GET /api/admin/retention — the policies.
 * PATCH /api/admin/retention — change one policy.
 * POST /api/admin/retention — run the sweep now.
 *
 * Admin-only. The sweep is idempotent and never touches a medical file.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const policies = await listRetentionPolicies();
    return NextResponse.json(policies);
  } catch (e) {
    return handleRouteError(e, 'Failed to load retention policies');
  }
}

export async function PATCH(req: NextRequest) {
  const requestId = randomUUID();
  try {
    const admin = await requireAdmin(req);
    const body = await req.json();

    const dataType = body.dataType as RetentionDataType;
    if (!Object.values(RetentionDataType).includes(dataType)) {
      return NextResponse.json({ error: 'Invalid data type', requestId }, { status: 400 });
    }

    const rawDays = body.retentionDays;
    if (rawDays !== null && rawDays !== undefined) {
      if (typeof rawDays !== 'number' || !Number.isInteger(rawDays) || rawDays < 1) {
        return NextResponse.json({ error: 'Invalid retention days', requestId }, { status: 400 });
      }
    }

    const retentionDays = rawDays === undefined || rawDays === null ? null : rawDays;
    await updateRetentionPolicy(dataType, retentionDays);

    await writeAudit(
      {
        userId: admin.userId,
        action: AUDIT_ACTIONS.SETTINGS_UPDATED,
        entityType: 'RetentionPolicy',
        entityId: dataType,
        // The type and the number of days — never anything about a patient.
        metadata: { dataType, retentionDays },
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    return NextResponse.json({ dataType, retentionDays });
  } catch (e) {
    return handleRouteError(e, 'Failed to update retention policy', 400);
  }
}

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  try {
    const admin = await requireAdmin(req);

    const results = await runRetentionSweep();

    await writeAudit(
      {
        userId: admin.userId,
        action: AUDIT_ACTIONS.SETTINGS_UPDATED,
        entityType: 'RetentionPolicy',
        entityId: 'sweep',
        metadata: { types: results.length },
        ipAddress: getClientIp(req),
      },
      { requestId }
    );

    return NextResponse.json(results);
  } catch (e) {
    return handleRouteError(e, 'Failed to run the retention sweep', 400);
  }
}
