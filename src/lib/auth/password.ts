import bcrypt from 'bcryptjs';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * A committed, constant bcrypt hash of a fixed random placeholder, at the
 * same cost factor (10) the real hashes use.
 *
 * It exists so that the **absent-user** login path performs the same bcrypt
 * work as the wrong-password path. Without it, a request for a non-existent
 * account answers measurably faster than one for an existing account, which
 * turns the login endpoint into an account-existence oracle.
 *
 * This hash is a **constant, not a secret**: it is published in the source,
 * it is not a credential, and it protects no real account. What matters is
 * only that it is a valid bcrypt hash at cost 10, so the comparison costs
 * the same as a real one.
 */
export const DUMMY_PASSWORD_HASH =
  '$2b$10$0ql8iw7Znm2uimoLnJ7V..Q1LXuvu04cMIOlmbQ5HZhm/qqE.tnpO';

/**
 * Runs a bcrypt comparison against the dummy hash.
 *
 * Used on the absent-user path so that every login attempt performs exactly
 * one bcrypt comparison.
 */
export async function verifyPasswordDummy(password: string): Promise<boolean> {
  return bcrypt.compare(password, DUMMY_PASSWORD_HASH);
}
