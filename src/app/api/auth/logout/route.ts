import { NextRequest, NextResponse } from 'next/server';
import { logout } from '@/lib/auth/auth';
import { clearAuthCookies } from '@/lib/auth/cookies';
import { writeAudit } from '@/lib/audit/log';
import { AUDIT_ACTIONS } from '@/lib/audit/actions';
import { getClientIp } from '@/lib/auth/request';

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get('refresh_token')?.value;

  if (refreshToken) {
    try {
      await logout(refreshToken);
    } catch {
      // ignore
    }
  }

  // The logout itself must not fail because the audit write failed.
  await writeAudit(
    {
      action: AUDIT_ACTIONS.AUTH_LOGOUT,
      entityType: 'User',
      ipAddress: getClientIp(req),
    },
    { requestId: 'logout' }
  );

  const res = NextResponse.json({ ok: true });
  return clearAuthCookies(res);
}
