// Known placeholder values that must never be used as a real JWT signing secret.
// Compared in memory only — the secret itself is never logged.
const KNOWN_PLACEHOLDERS = new Set(['JWT_SECRET', 'string_of_length_32_characters']);

const MIN_LENGTH = 32;

export function assertStrongJwtSecret(): void {
  const secret = process.env.JWT_SECRET;

  if (typeof secret !== 'string' || secret.length === 0) {
    throw new Error(
      'JWT_SECRET is missing. Set JWT_SECRET to a strong random value (at least 32 characters) in your environment before starting the app.'
    );
  }

  if (KNOWN_PLACEHOLDERS.has(secret)) {
    throw new Error(
      'JWT_SECRET is set to a known placeholder value. Replace it with a strong random secret before starting the app.'
    );
  }

  if (secret.length < MIN_LENGTH) {
    throw new Error(
      `JWT_SECRET is too short (${secret.length} characters). It must be at least ${MIN_LENGTH} characters long.`
    );
  }
}
