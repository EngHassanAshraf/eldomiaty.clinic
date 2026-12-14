import { Resend } from 'resend';

/**
 * The email provider client.
 *
 * Every failure mode returns `{ ok: false }` — the function **never throws**.
 * The caller (the outbox sender) decides what to do with the failure, and a
 * mail server being down must never fail a payment approval.
 *
 * Two provider facts drive the design:
 *
 * - **Idempotency keys are kept for 24 hours.** A repeat request with the same
 *   key *and the same payload* returns the original response without sending
 *   again. A repeat with the same key but a *different* payload is a **409
 *   conflict**. The key is therefore the outbox row id, passed through
 *   unmodified — regenerating it per attempt would defeat the guarantee.
 * - **The payload must be frozen at enqueue time.** It is; see
 *   `src/lib/notifications/outbox.ts`.
 *
 * The 5-second timeout below is also what sets the worker's stale-`SENDING`
 * threshold of 10 minutes.
 */

const PROVIDER_TIMEOUT_MS = 5_000;

let _client: Resend | null = null;

function getClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  if (!_client) {
    _client = new Resend(apiKey);
  }
  return _client;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  /**
   * The provider's idempotency key. It must be stable across retries — the
   * outbox row id is the right value.
   */
  idempotencyKey: string;
}

export interface SendEmailResult {
  ok: boolean;
  /** The provider's message id, when the send was accepted. */
  messageId?: string;
  /** A short, non-sensitive error marker. Never contains the address. */
  error?: string;
  /**
   * Whether retrying could plausibly succeed. A 409 (idempotency conflict) is
   * **not** retryable: it means the payload changed under the same key, which
   * is a bug, and retrying will fail identically.
   */
  retryable?: boolean;
}

/**
 * Maps a provider error onto the retryable/non-retryable split.
 *
 * Retryable: 429, 500 and any other 5xx — a transient condition.
 * Not retryable: 400 `validation_error`, 401 `authentication_error`, 403
 * (domain not verified) and **409** (idempotency conflict).
 */
export function classifyProviderError(status: number, _code?: string): { retryable: boolean } {
  if (status === 409) return { retryable: false };
  if (status === 400 || status === 401 || status === 403) return { retryable: false };
  if (status === 429) return { retryable: true };
  if (status >= 500) return { retryable: true };
  return { retryable: false };
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const client = getClient();
  if (!client) {
    return { ok: false, error: 'not-configured' };
  }

  const from = process.env.RESEND_FROM_EMAIL;
  if (!from) {
    return { ok: false, error: 'not-configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  try {
    const response = await client.emails.send(
      {
        from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      },
      {
        idempotencyKey: input.idempotencyKey,
        signal: controller.signal,
      }
    );

    if (response.error) {
      const status = response.error.statusCode ?? 0;
      const { retryable } = classifyProviderError(status, response.error.name);
      return {
        ok: false,
        error: `${status || 'unknown'}:${response.error.name}`,
        retryable,
      };
    }

    return { ok: true, messageId: response.data?.id };
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return { ok: false, error: 'timeout', retryable: true };
    }

    // A network-level failure is transient by nature.
    return { ok: false, error: 'network', retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether the provider is configured. Used by the admin UI to explain why
 * notifications are not being sent, without ever exposing the key.
 */
export function isProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}
