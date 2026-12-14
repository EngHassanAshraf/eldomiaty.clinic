/**
 * Verifies the rate-limit boot probe against the live database.
 *
 * Usage: npx tsx scripts/verify-rate-limit-probe.ts
 */
import { assertRateLimitRpcAvailable } from '../src/lib/auth/rate-limit';

async function main() {
  await assertRateLimitRpcAvailable();
  console.log('OK: rate_limit_hit is present and callable');
}

main()
  .catch((e) => {
    console.error('FAILED: the boot probe would refuse to start the app.');
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    const { prisma } = await import('../src/lib/prisma/client');
    await prisma.$disconnect();
  });
