/**
 * Maintenance-mode decision.
 *
 * The decision is a function of three inputs — the read outcome, the flag
 * value, and the last known flag value — because a database outage changes the
 * correct answer. Collapsing the outage case into "fail open" is wrong when the
 * clinic has *enabled* maintenance: an unreachable database is exactly the
 * situation maintenance mode exists for.
 *
 * Three states, not two:
 *
 * | Read      | Last known flag | Decision                  | Why |
 * |-----------|-----------------|---------------------------|-----|
 * | succeeds  | —               | `enabled && role !== ADMIN` | The normal case. |
 * | fails     | `enabled: true` | serve the maintenance page | The clinic said the site is down; honour it. |
 * | fails     | `enabled: false`| serve the site            | The clinic did not ask for the site to be hidden. |
 * | fails     | unknown         | serve the site            | No instruction to honour; keep the site up. |
 *
 * **An admin always sees the real site** in every branch. That invariant is
 * what makes the fail-closed branch safe — the clinic can still reach the
 * dashboard to fix the problem.
 *
 * This module is deliberately pure so it can be unit-tested without rendering
 * the layout or touching the database.
 */

export type MaintenanceRole = 'ADMIN' | 'USER' | undefined | null;

export interface MaintenanceDecisionInput {
  /** True when the database read succeeded. */
  readOk: boolean;
  /** The freshly read flag, when `readOk` is true. */
  enabled?: boolean;
  /**
   * The last known flag from the cache. `undefined` means "never read / no
   * cache". This is only consulted when `readOk` is false.
   */
  lastKnownEnabled?: boolean;
  /** The role of the requesting user. */
  role?: MaintenanceRole;
}

export interface MaintenanceDecision {
  /** True when the maintenance page should be served. */
  serveMaintenance: boolean;
  /** Which of the three branches produced the decision. */
  branch: 'read-ok' | 'read-failed-known-enabled' | 'read-failed-known-disabled' | 'read-failed-unknown';
}

/**
 * Whether the maintenance page should replace the site.
 *
 * Kept separate from `resolveMaintenance` so the role rule can be asserted on
 * its own.
 */
export function isMaintenanceActive(enabled: boolean, role: MaintenanceRole): boolean {
  return enabled && role !== 'ADMIN';
}

export function resolveMaintenance(input: MaintenanceDecisionInput): MaintenanceDecision {
  const { readOk, enabled, lastKnownEnabled, role } = input;

  if (readOk) {
    return {
      serveMaintenance: isMaintenanceActive(Boolean(enabled), role),
      branch: 'read-ok',
    };
  }

  // The read failed. Only a *known* enabled flag is honoured.
  if (lastKnownEnabled === true) {
    return {
      serveMaintenance: isMaintenanceActive(true, role),
      branch: 'read-failed-known-enabled',
    };
  }

  if (lastKnownEnabled === false) {
    return {
      serveMaintenance: false,
      branch: 'read-failed-known-disabled',
    };
  }

  return {
    serveMaintenance: false,
    branch: 'read-failed-unknown',
  };
}
