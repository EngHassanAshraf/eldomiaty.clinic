-- The language notifications are sent in. Defaults to Arabic, the clinic's
-- primary patient language; it is set at registration from the client's locale.
ALTER TABLE "users" ADD COLUMN "locale" VARCHAR(2) NOT NULL DEFAULT 'ar';

-- The purpose of a one-time token. Created before the table that uses it.
CREATE TYPE "AuthTokenPurpose" AS ENUM ('PASSWORD_RESET', 'EMAIL_VERIFICATION');

-- The lifecycle of an outbox row.
--
-- `SENDING` is what makes the claim exclusive: whoever moves a row out of
-- `PENDING` owns the send, and the loser of the race gets `null` and does not
-- send at all.
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'FAILED');

-- Notification outbox.
--
-- The outbox guarantees that a message is *promised* exactly when the business
-- change commits, and delivered at-least-once with the provider's idempotency
-- key de-duplicating retries.
--
-- Design notes that are not obvious from the columns:
--
--   * `idempotency_key` is NON-NULLABLE. A missing key must be a database
--     error, not a silent duplicate delivery.
--   * `subject`, `body_html` and `body_text` hold the **rendered, frozen**
--     message. They are rendered once at enqueue time, inside the business
--     transaction, so every retry presents an identical payload to the
--     provider. Re-rendering at send time would change the payload under the
--     same idempotency key, and the provider would answer 409.
--   * The bodies are stored ENCRYPTED (AES-256-GCM). The IV and auth tag are
--     separate columns; the key is derived per row with HKDF-SHA256.
--   * The outbox stores **no address**. The recipient is a `user_id`; the
--     address is read from `users` at send time.
CREATE TABLE "notification_outbox" (
    "id" TEXT NOT NULL,
    "event_type" VARCHAR(64) NOT NULL,
    "idempotency_key" VARCHAR(191) NOT NULL,
    "entity_id" VARCHAR(64),
    "recipient_user_id" TEXT NOT NULL,
    "locale" VARCHAR(2) NOT NULL DEFAULT 'ar',
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_error" VARCHAR(500),
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "subject" VARCHAR(300) NOT NULL,
    "body_html" TEXT NOT NULL,
    "body_text" TEXT NOT NULL,
    "payload_iv" VARCHAR(64),
    "payload_auth_tag" VARCHAR(64),

    CONSTRAINT "notification_outbox_pkey" PRIMARY KEY ("id")
);

-- The enqueue-uniqueness guarantee: one outbox row per logical business event.
CREATE UNIQUE INDEX "notification_outbox_idempotency_key_key" ON "notification_outbox"("idempotency_key");

-- The worker's claim query: PENDING rows whose next attempt is due.
CREATE INDEX "notification_outbox_status_next_attempt_at_idx" ON "notification_outbox"("status", "next_attempt_at");

-- The stale-SENDING reclaim query.
CREATE INDEX "notification_outbox_status_updated_at_idx" ON "notification_outbox"("status", "updated_at");

-- The retention sweep.
CREATE INDEX "notification_outbox_sent_at_idx" ON "notification_outbox"("sent_at");

-- Auth tokens: one-time links for password reset and email verification.
--
-- `token_hash` is the SHA-256 of the raw token and is the lookup key. The raw
-- token is never stored in plaintext: it exists in exactly two places at any
-- moment — in memory in the request that created it, and encrypted inside the
-- outbox row that will deliver it.
CREATE TABLE "auth_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "purpose" "AuthTokenPurpose" NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");
CREATE INDEX "auth_tokens_user_id_idx" ON "auth_tokens"("user_id");
CREATE INDEX "auth_tokens_expires_at_idx" ON "auth_tokens"("expires_at");

ALTER TABLE "notification_outbox"
    ADD CONSTRAINT "notification_outbox_recipient_user_id_fkey"
    FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "auth_tokens"
    ADD CONSTRAINT "auth_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
