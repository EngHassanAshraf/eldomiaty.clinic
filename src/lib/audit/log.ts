import { prisma } from '@/lib/prisma/client';
import { Prisma } from '@prisma/client';
import { logError } from '@/lib/log';
import { auditClassOf, AUDIT_CLASS, type AuditAction } from './actions';
import { getClientIp } from '@/lib/auth/request';
import type { NextRequest } from 'next/server';

/**
 * The single audit writer.
 *
 * Every audited action goes through here, so the failure semantics are
 * enforced in one place rather than remembered at each call site.
 *
 * **Class A (atomic)** — the write happens *inside* the caller's transaction.
 * If the insert fails, the business mutation rolls back. The caller is
 * responsible for using `writeAuditInTransaction`; `writeAudit` is for Class B.
 *
 * **Class B (best-effort)** — the write is attempted outside the business
 * transaction. On failure it is caught, logged with the stable marker
 * `errorName: 'AuditWriteFailed'`, and swallowed. A dropped Class B row is
 * otherwise invisible, so the marker is the only signal it exists — and the
 * ability to alert on that marker is part of the release gate.
 *
 * **Privacy rules for `metadata`:** key names, counts, booleans and enums
 * only. Never a password, a token, a request body, a raw email, a raw phone
 * number, an amount, or clinical text.
 *
 * `ipAddress` is a personal identifier: it is stored in its own column (that
 * is the field's stated purpose) but is **never** written into `metadata`,
 * never logged, and never returned by any endpoint except the admin
 * audit viewer.
 */

/** The subset of the Prisma client a transaction provides. */
export interface AuditClient {
  auditLog: {
    create(args: unknown): Promise<unknown>;
    createMany(args: unknown): Promise<unknown>;
  };
}

export interface WriteAuditInput {
  /** The acting user, when there is one. */
  userId?: string | null;
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  /**
   * Key names, counts, booleans and enums only. Never personal data.
   */
  metadata?: Record<string, unknown>;
  /** The request's client IP. Populated for Class A and B actions. */
  ipAddress?: string | null;
  /** The request, when one is available — the IP is read from it. */
  req?: NextRequest;
}

export interface WriteAuditOptions {
  /**
   * The caller's transaction client. When supplied, the write is part of that
   * transaction and a failure **propagates** — which is what Class A needs.
   */
  tx?: AuditClient;
  /** Overrides the request ID used in the failure log. */
  requestId?: string;
}

function resolveIpAddress(input: WriteAuditInput): string | null {
  if (input.ipAddress !== undefined) return input.ipAddress;
  if (input.req) return getClientIp(input.req);
  return null;
}

function buildData(input: WriteAuditInput): Prisma.AuditLogUncheckedCreateInput {
  return {
    userId: input.userId ?? null,
    action: input.action,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata as Prisma.InputJsonValue | undefined,
    ipAddress: resolveIpAddress(input),
  };
}

/**
 * Writes an audit row **inside the caller's transaction**.
 *
 * A failure **propagates** — that is the Class A contract: the state change
 * and the audit row commit or neither does.
 */
export async function writeAuditInTransaction(
  tx: AuditClient,
  input: WriteAuditInput
): Promise<void> {
  await tx.auditLog.create({ data: buildData(input) });
}

/**
 * Writes an audit row outside the business transaction (Class B).
 *
 * A failure is caught and logged with `errorName: 'AuditWriteFailed'`; the
 * business operation still succeeds. The marker is deliberately greppable so
 * dropped rows can be counted.
 */
export async function writeAudit(
  input: WriteAuditInput,
  options: WriteAuditOptions = {}
): Promise<void> {
  if (options.tx) {
    // A transaction was supplied: the caller wants atomicity.
    await writeAuditInTransaction(options.tx, input);
    return;
  }

  try {
    await prisma.auditLog.create({ data: buildData(input) });
  } catch (e) {
    logError({
      route: 'audit',
      method: 'WRITE',
      requestId: options.requestId ?? 'audit',
      errorName: 'AuditWriteFailed',
      code: input.action,
      stack: e instanceof Error ? e.stack : undefined,
    });
  }
}

/**
 * Writes several audit rows inside the caller's transaction.
 */
export async function writeAuditManyInTransaction(
  tx: AuditClient,
  inputs: WriteAuditInput[]
): Promise<void> {
  if (inputs.length === 0) return;

  await tx.auditLog.createMany({
    data: inputs.map((input) => buildData(input)),
  });
}

/**
 * Writes several audit rows outside the business transaction (Class B).
 */
export async function writeAuditMany(
  inputs: WriteAuditInput[],
  options: WriteAuditOptions = {}
): Promise<void> {
  if (inputs.length === 0) return;

  if (options.tx) {
    await writeAuditManyInTransaction(options.tx, inputs);
    return;
  }

  try {
    await prisma.auditLog.createMany({ data: inputs.map((input) => buildData(input)) });
  } catch (e) {
    logError({
      route: 'audit',
      method: 'WRITE',
      requestId: options.requestId ?? 'audit',
      errorName: 'AuditWriteFailed',
      code: inputs.map((i) => i.action).join(','),
      stack: e instanceof Error ? e.stack : undefined,
    });
  }
}

/**
 * The class of an action, re-exported so call sites need one import.
 */
export { AUDIT_CLASS, auditClassOf };
export type { AuditAction };
