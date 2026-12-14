-- Rate limit buckets.
--
-- `bucket_key` holds a keyed HMAC (see src/lib/auth/rate-limit.ts), never a raw
-- email, phone number or IP address. A database dump therefore reveals nothing
-- about the identifiers behind the counters.
CREATE TABLE "rate_limit_buckets" (
    "bucket_key" VARCHAR(128) NOT NULL,
    "hits" INTEGER NOT NULL DEFAULT 0,
    "window_start" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_limit_buckets_pkey" PRIMARY KEY ("bucket_key")
);

-- Sweep index: expired buckets are deleted in bounded batches.
CREATE INDEX "rate_limit_buckets_expires_at_idx" ON "rate_limit_buckets"("expires_at");

-- The bucket table is not readable by other roles.
REVOKE ALL ON TABLE "rate_limit_buckets" FROM PUBLIC;

-- Atomic check-and-increment.
--
-- The read, the reset-on-expiry, the increment and the decision are ONE
-- statement, so 20 concurrent calls with the same key leave `hits` at exactly
-- 20. The database is a transaction-mode pooler (pgbouncer=true): advisory
-- locks, LISTEN and session state are unavailable, so a single statement is
-- the only correct way to serialise the counter.
--
-- SECURITY INVOKER (the default) + a pinned search_path: the function must not
-- resolve `now()` or `make_interval` against an attacker-controlled schema.
CREATE OR REPLACE FUNCTION rate_limit_hit(
    p_key TEXT,
    p_limit INTEGER,
    p_window_seconds INTEGER
)
RETURNS TABLE (
    allowed BOOLEAN,
    remaining INTEGER,
    retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMP := now();
    v_hits INTEGER;
    v_allowed BOOLEAN;
    v_remaining INTEGER;
    v_retry_after INTEGER;
BEGIN
    INSERT INTO rate_limit_buckets AS b (bucket_key, hits, window_start, expires_at)
    VALUES (
        p_key,
        1,
        v_now,
        v_now + make_interval(secs => p_window_seconds)
    )
    ON CONFLICT (bucket_key) DO UPDATE
    SET
        hits = CASE
            WHEN b.window_start < v_now - make_interval(secs => p_window_seconds)
            THEN 1
            ELSE b.hits + 1
        END,
        window_start = CASE
            WHEN b.window_start < v_now - make_interval(secs => p_window_seconds)
            THEN v_now
            ELSE b.window_start
        END,
        expires_at = CASE
            WHEN b.window_start < v_now - make_interval(secs => p_window_seconds)
            THEN v_now + make_interval(secs => p_window_seconds)
            ELSE b.expires_at
        END
    RETURNING
        b.hits,
        (b.hits <= p_limit),
        GREATEST(p_limit - b.hits, 0),
        GREATEST(CEIL(EXTRACT(EPOCH FROM (b.expires_at - v_now)))::INTEGER, 0)
    INTO v_hits, v_allowed, v_remaining, v_retry_after;

    allowed := v_allowed;
    remaining := v_remaining;
    retry_after_seconds := v_retry_after;

    RETURN NEXT;
END;
$$;
