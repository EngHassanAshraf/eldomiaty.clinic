/**
 * Signed-URL lifetimes.
 *
 * **One owner.** Every signed URL in the codebase takes its TTL from this
 * module. The four call sites previously used four different values — 3600,
 * 300, 60 and 60 — with no stated reason for the difference. A signed URL is
 * a bearer credential: whoever holds it can read the object until it expires.
 * The lifetime is therefore a security parameter, and a security parameter
 * with four ad-hoc values is not a policy.
 *
 * The policy:
 *
 * | Object | TTL | Why |
 * |---|---|---|
 * | Medical PDF, full access | 5 minutes | The most sensitive object in the system. A patient may need to reload the viewer, which re-requests a fresh URL — a long TTL buys nothing. |
 * | Medical PDF, preview | 5 minutes | Same object class, and a preview is a substitute for the full file. |
 * | Payment proof screenshot | 5 minutes | Viewed by an admin during a decision. Long enough to read, short enough that a leaked URL is not a lasting problem. |
 * | The default | 5 minutes | Any call site that forgets to pass a TTL gets the **shortest** value, not the longest. |
 *
 * The default is deliberately the *shortest* value. A forgotten argument
 * should fail closed, not open.
 */

/** The full-access medical PDF. */
export const SIGNED_URL_TTL_FULL_ACCESS_SECONDS = 5 * 60;

/** The preview medical PDF. */
export const SIGNED_URL_TTL_PREVIEW_SECONDS = 5 * 60;

/** The payment proof screenshot, read by an admin during a decision. */
export const SIGNED_URL_TTL_PAYMENT_PROOF_SECONDS = 5 * 60;

/**
 * The fallback for any signed URL created without an explicit TTL.
 *
 * This is the **shortest** permitted value on purpose: a call site that
 * forgets to pass a TTL must fail closed.
 */
export const SIGNED_URL_TTL_DEFAULT_SECONDS = 5 * 60;

/**
 * The longest TTL any signed URL may have. A caller asking for more is
 * clamped, so an accidental `60 * 60 * 24` cannot turn a medical file into a
 * day-long bearer credential.
 */
export const SIGNED_URL_TTL_MAX_SECONDS = 5 * 60;

/**
 * Clamps a requested TTL into the permitted range.
 */
export function clampSignedUrlTtl(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return SIGNED_URL_TTL_DEFAULT_SECONDS;
  }
  return Math.min(Math.floor(seconds), SIGNED_URL_TTL_MAX_SECONDS);
}
