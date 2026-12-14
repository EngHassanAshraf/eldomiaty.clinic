import { assertStrongJwtSecret } from '@/lib/auth/secret';
import { assertRateLimitRpcAvailable } from '@/lib/auth/rate-limit';

/**
 * Node-only boot assertions.
 * (move your original doc comment here)
 */
export async function registerNode(): Promise<void> {
  assertStrongJwtSecret();
  await assertRateLimitRpcAvailable();
}