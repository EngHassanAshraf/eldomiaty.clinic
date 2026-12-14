import { NextResponse } from 'next/server';
import { HttpError } from './http-error';
import { logError } from '../log';

export interface RouteErrorContext {
  route?: string;
  method?: string;
  requestId?: string;
}

/**
 * Converts a caught route-handler error into the appropriate NextResponse.
 *
 * Convention:
 *   - HttpError           → { error: code } + its status (typed, never leaks)
 *   - 'Unauthorized'      → 401  (unchanged)
 *   - 'Forbidden'         → 403  (unchanged)
 *   - Prisma P2002        → 409 conflict   (by code only)
 *   - Prisma P2025        → 404 not-found (by code only)
 *   - anything else       → log + { error: fallbackMsg } + fallbackStatus
 *
 * Internals (SQL/Prisma text, messages, stacks) are logged server-side and
 * never returned to the client. A requestId is added to every response and
 * log entry so support can trace a failure without PII.
 */
export function handleRouteError(
  e: unknown,
  fallbackMsg: string,
  fallbackStatus: number = 500,
  ctx: RouteErrorContext = {}
): NextResponse {
  const requestId = ctx.requestId ?? crypto.randomUUID();
  const logInput = {
    route: ctx.route ?? 'unknown',
    method: ctx.method ?? 'unknown',
    requestId,
  };

  if (e instanceof HttpError) {
    logError({ ...logInput, errorName: e.name, code: e.code, stack: e.stack });
    return NextResponse.json({ error: e.code, requestId }, { status: e.status });
  }

  if (e instanceof Error) {
    if (e.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized', requestId }, { status: 401 });
    }
    if (e.message === 'Forbidden') {
      return NextResponse.json({ error: 'Forbidden', requestId }, { status: 403 });
    }

    const prismaCode = (e as { code?: string }).code;
    if (prismaCode === 'P2002') {
      logError({
        ...logInput,
        errorName: e.name,
        code: 'P2002',
        target: (e as { meta?: { target?: string[] } }).meta?.target,
        stack: e.stack,
      });
      return NextResponse.json({ error: 'conflict', requestId }, { status: 409 });
    }
    if (prismaCode === 'P2025') {
      logError({
        ...logInput,
        errorName: e.name,
        code: 'P2025',
        target: (e as { meta?: { target?: string[] } }).meta?.target,
        stack: e.stack,
      });
      return NextResponse.json({ error: 'not-found', requestId }, { status: 404 });
    }

    // Internal error — log server-side, return the safe fallback to the client.
    logError({ ...logInput, errorName: e.name, stack: e.stack });
    return NextResponse.json({ error: fallbackMsg, requestId }, { status: fallbackStatus });
  }

  logError({ ...logInput, errorName: 'UnknownError' });
  return NextResponse.json({ error: fallbackMsg, requestId }, { status: fallbackStatus });
}
