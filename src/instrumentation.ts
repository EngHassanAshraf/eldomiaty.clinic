
/**
 * Next.js instrumentation entry point. Runs at boot.
 *
 * Two boot-time assertions:
 *
 * 1. The JWT signing secret must be present, long enough, and not a
 *    placeholder.
 * 2. The rate-limit RPC must exist and be callable.
 *
 * The second assertion matters because the limiter **fails closed** on a
 * missing or misconfigured RPC (Â§2.3b). Without a boot probe, that failure
 * would surface as a 503 on every login and registration at runtime â€” or, if
 * the limiter were to fail open, as a silently absent control. Failing at boot
 * turns it into a deploy-time rejection, which is where it belongs.
 */

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerNode } = await import('./instrumentation-node');
    await registerNode();
  }
}