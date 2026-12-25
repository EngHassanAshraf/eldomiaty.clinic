/**
 * Shared identity normalization for auth and rate limiting.
 *
 * One implementation each, so the account lookup and the rate-limit key
 * derivation can never disagree on what "the same email/phone" means.
 *
 * - `normalizeEmail`: trim + lowercase (the only form ever stored or
 *   looked up; also the form hashed into rate-limit bucket keys).
 * - `normalizePhone`: Egyptian unification — `+2010…`, `2010…`,
 *   `0010…` and `010…` all collapse to the `01…` national form. This is
 *   the behavior the account paths (`auth.ts`) have always used; the
 *   rate limiter previously used a digits-only strip, so bucket keys for
 *   the same number written in different formats could differ — one
 *   deliberate bucket-key reset on deploy is accepted and documented
 *   here (windows are minutes-to-hours, so the reset self-heals).
 */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** يوحّد الأرقام المصرية: +2010... و 2010... و 0010... → 010... */
export function normalizePhone(phone: string): string {
  let p = phone.trim().replace(/[\s\-()]/g, '');
  if (p.startsWith('+')) p = p.slice(1);
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('20') && p.length === 12) p = '0' + p.slice(2);
  return p;
}
