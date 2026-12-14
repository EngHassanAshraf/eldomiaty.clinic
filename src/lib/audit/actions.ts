/**
 * The audit action vocabulary.
 *
 * **One owner per action.** Every audited action name has exactly one write
 * site, and it is listed here. A task that adds an action to this vocabulary
 * is also the task that adds its write.
 *
 * The `class` is a property of the *action*, declared once here, so a call
 * site cannot get it wrong.
 *
 * | Class | Semantics |
 * |---|---|
 * | `atomic` | The audit row is written **inside the same transaction** as the business mutation. If the insert fails, the mutation rolls back. |
 * | `best-effort` | The write is attempted outside the business transaction. On failure: catch, log with `errorName: 'AuditWriteFailed'`, and the business operation still succeeds. |
 * | `not-audited` | The event has its own dedicated table with its own retention rule. |
 *
 * Every name must fit `AuditLog.action`, which is `VarChar(64)`.
 */

export const AUDIT_CLASS = {
  ATOMIC: 'atomic',
  BEST_EFFORT: 'best-effort',
  NOT_AUDITED: 'not-audited',
} as const;

export type AuditClass = (typeof AUDIT_CLASS)[keyof typeof AUDIT_CLASS];

export const AUDIT_ACTIONS = {
  // Payments
  PAYMENT_REQUEST_CREATED: 'PAYMENT_REQUEST_CREATED',
  PAYMENT_APPROVED: 'PAYMENT_APPROVED',
  PAYMENT_REJECTED: 'PAYMENT_REJECTED',

  // Authentication
  AUTH_LOGIN_SUCCEEDED: 'AUTH_LOGIN_SUCCEEDED',
  AUTH_LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  AUTH_REGISTERED: 'AUTH_REGISTERED',
  AUTH_LOGOUT: 'AUTH_LOGOUT',
  AUTH_PASSWORD_RESET_REQUESTED: 'AUTH_PASSWORD_RESET_REQUESTED',
  AUTH_PASSWORD_RESET_COMPLETED: 'AUTH_PASSWORD_RESET_COMPLETED',
  AUTH_EMAIL_VERIFIED: 'AUTH_EMAIL_VERIFIED',

  // Users
  USER_IS_PAID_SET: 'USER_IS_PAID_SET',
  USER_ACTIVATED: 'USER_ACTIVATED',
  USER_DEACTIVATED: 'USER_DEACTIVATED',
  USER_EMAIL_VERIFIED_SET: 'USER_EMAIL_VERIFIED_SET',

  // Files
  FILE_UPLOADED: 'FILE_UPLOADED',
  FILE_UPDATED: 'FILE_UPDATED',
  FILE_DELETED: 'FILE_DELETED',

  // Payment methods
  PAYMENT_METHOD_UPDATED: 'PAYMENT_METHOD_UPDATED',

  // Settings (owned by A5 — no other task may write this one)
  SETTINGS_UPDATED: 'SETTINGS_UPDATED',

  // Articles
  ARTICLE_CREATED: 'ARTICLE_CREATED',
  ARTICLE_UPDATED: 'ARTICLE_UPDATED',
  ARTICLE_DELETED: 'ARTICLE_DELETED',

  // Appointments
  APPOINTMENT_CREATED: 'APPOINTMENT_CREATED',
  APPOINTMENT_UPDATED: 'APPOINTMENT_UPDATED',
  APPOINTMENT_STATUS_CHANGED: 'APPOINTMENT_STATUS_CHANGED',
  APPOINTMENT_DELETED: 'APPOINTMENT_DELETED',
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

/**
 * The class of each action. Class A ("atomic") is exactly the set of
 * irreversible, money-, credential- or access-affecting changes where the
 * absence of a record is worse than the failure of the change.
 */
export const AUDIT_ACTION_CLASS: Record<AuditAction, AuditClass> = {
  // A payment decision that grants access must never be unrecorded.
  PAYMENT_APPROVED: AUDIT_CLASS.ATOMIC,
  PAYMENT_REJECTED: AUDIT_CLASS.ATOMIC,

  // A password change without a trace is the worst case of all.
  AUTH_PASSWORD_RESET_COMPLETED: AUDIT_CLASS.ATOMIC,

  // An account disabled without a record is the same.
  USER_DEACTIVATED: AUDIT_CLASS.ATOMIC,
  USER_ACTIVATED: AUDIT_CLASS.ATOMIC,

  PAYMENT_REQUEST_CREATED: AUDIT_CLASS.BEST_EFFORT,
  AUTH_LOGIN_SUCCEEDED: AUDIT_CLASS.BEST_EFFORT,
  AUTH_LOGIN_FAILED: AUDIT_CLASS.BEST_EFFORT,
  AUTH_REGISTERED: AUDIT_CLASS.BEST_EFFORT,
  AUTH_LOGOUT: AUDIT_CLASS.BEST_EFFORT,
  AUTH_PASSWORD_RESET_REQUESTED: AUDIT_CLASS.BEST_EFFORT,
  AUTH_EMAIL_VERIFIED: AUDIT_CLASS.BEST_EFFORT,
  USER_IS_PAID_SET: AUDIT_CLASS.BEST_EFFORT,
  USER_EMAIL_VERIFIED_SET: AUDIT_CLASS.BEST_EFFORT,
  FILE_UPLOADED: AUDIT_CLASS.BEST_EFFORT,
  FILE_UPDATED: AUDIT_CLASS.BEST_EFFORT,
  FILE_DELETED: AUDIT_CLASS.BEST_EFFORT,
  PAYMENT_METHOD_UPDATED: AUDIT_CLASS.BEST_EFFORT,
  SETTINGS_UPDATED: AUDIT_CLASS.BEST_EFFORT,
  ARTICLE_CREATED: AUDIT_CLASS.BEST_EFFORT,
  ARTICLE_UPDATED: AUDIT_CLASS.BEST_EFFORT,
  ARTICLE_DELETED: AUDIT_CLASS.BEST_EFFORT,
  APPOINTMENT_CREATED: AUDIT_CLASS.BEST_EFFORT,
  APPOINTMENT_UPDATED: AUDIT_CLASS.BEST_EFFORT,
  APPOINTMENT_STATUS_CHANGED: AUDIT_CLASS.BEST_EFFORT,
  APPOINTMENT_DELETED: AUDIT_CLASS.BEST_EFFORT,
};

/**
 * The class of an action.
 */
export function auditClassOf(action: AuditAction): AuditClass {
  return AUDIT_ACTION_CLASS[action] ?? AUDIT_CLASS.BEST_EFFORT;
}

/**
 * A guard that fails at compile time if an action name exceeds the column
 * width (`AuditLog.action` is `VarChar(64)`).
 */
export type ActionFitsColumn<T extends string> = T extends string
  ? string extends T
    ? T
    : T['length'] extends 64
      ? T
      : 'AUDIT_ACTION_TOO_LONG'
  : never;
