import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Outbox payload encryption.
 *
 * The outbox stores the **rendered** message so that every retry presents an
 * identical payload to the provider. That payload contains the raw one-time
 * token, so it must be encrypted at rest.
 *
 * Design:
 *
 * - **AES-256-GCM** — authenticated. A tampered ciphertext fails to decrypt
 *   rather than yielding a wrong token.
 * - **Per-row subkey** derived with **HKDF-SHA256** from
 *   `NOTIFICATION_ENCRYPTION_KEY`, using the outbox row id as the `info`
 *   parameter. A ciphertext therefore cannot be moved between rows (a
 *   row-swapping attack).
 * - **AAD** = `outboxId || eventType || recipientUserId`, so a ciphertext
 *   cannot be replayed under a different event or recipient.
 *
 * The key is a dedicated secret. It is **not** `JWT_SECRET` and **not**
 * `RATE_LIMIT_SALT` — three unrelated secrets, three unrelated domains.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function getEncryptionKey(): Buffer {
  const key = process.env.NOTIFICATION_ENCRYPTION_KEY;

  if (typeof key !== 'string' || key.length === 0) {
    throw new Error(
      'NOTIFICATION_ENCRYPTION_KEY is missing. Set it to a base64-encoded 32-byte key before starting the app.'
    );
  }

  const decoded = Buffer.from(key, 'base64');
  if (decoded.length !== KEY_LENGTH) {
    throw new Error(
      `NOTIFICATION_ENCRYPTION_KEY must decode to exactly ${KEY_LENGTH} bytes (got ${decoded.length}).`
    );
  }

  return decoded;
}

/**
 * Derives the per-row subkey. The row id is the `info` parameter, so the key
 * is bound to that row.
 */
function deriveSubkey(outboxId: string): Buffer {
  return Buffer.from(
    hkdfSync('sha256', getEncryptionKey(), Buffer.alloc(0), outboxId, KEY_LENGTH)
  );
}

function buildAad(outboxId: string, eventType: string, recipientUserId: string): Buffer {
  return Buffer.from(`${outboxId}||${eventType}||${recipientUserId}`, 'utf8');
}

/**
 * Encrypts a payload for one specific outbox row.
 */
export function encryptPayload(
  plaintext: string,
  outboxId: string,
  eventType: string,
  recipientUserId: string
): EncryptedPayload {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, deriveSubkey(outboxId), iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  cipher.setAAD(buildAad(outboxId, eventType, recipientUserId));

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

/**
 * Decrypts a payload. Fails loudly if the ciphertext was tampered with, moved
 * to another row, or replayed under a different event or recipient.
 */
export function decryptPayload(
  encrypted: EncryptedPayload,
  outboxId: string,
  eventType: string,
  recipientUserId: string
): string {
  const decipher = createDecipheriv(
    ALGORITHM,
    deriveSubkey(outboxId),
    Buffer.from(encrypted.iv, 'base64'),
    { authTagLength: AUTH_TAG_LENGTH }
  );
  decipher.setAAD(buildAad(outboxId, eventType, recipientUserId));
  decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));

  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
