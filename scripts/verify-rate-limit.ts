import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const key = `__conftest_${Date.now()}`;

  // 1. Window reset: first call creates the row.
  const first = await prisma.$queryRaw<{ allowed: boolean; remaining: number; retry_after_seconds: number }[]>`
    SELECT * FROM rate_limit_hit(${key}, 5, 60)
  `;
  console.log('first  ', first[0]);

  // 2. Subsequent calls increment.
  for (let i = 0; i < 4; i += 1) {
    const r = await prisma.$queryRaw<{ allowed: boolean; remaining: number }[]>`
      SELECT * FROM rate_limit_hit(${key}, 5, 60)
    `;
    console.log(`call ${i + 2}`, r[0]);
  }

  // 3. The 6th call must be refused.
  const sixth = await prisma.$queryRaw<{ allowed: boolean; remaining: number; retry_after_seconds: number }[]>`
    SELECT * FROM rate_limit_hit(${key}, 5, 60)
  `;
  console.log('sixth  ', sixth[0]);

  // 4. The counter must be exactly 6.
  const row = await prisma.$queryRaw<{ hits: number }[]>`
    SELECT hits FROM rate_limit_buckets WHERE bucket_key = ${key}
  `;
  console.log('hits   ', row[0]);

  // 5. A 1-second window must reset.
  const shortKey = `__conftest_short_${Date.now()}`;
  await prisma.$queryRaw`SELECT * FROM rate_limit_hit(${shortKey}, 1, 1)`;
  const blocked = await prisma.$queryRaw<{ allowed: boolean }[]>`
    SELECT * FROM rate_limit_hit(${shortKey}, 1, 1)
  `;
  console.log('short blocked allowed =', blocked[0].allowed);
  await new Promise((r) => setTimeout(r, 1500));
  const afterWindow = await prisma.$queryRaw<{ allowed: boolean; remaining: number }[]>`
    SELECT * FROM rate_limit_hit(${shortKey}, 1, 1)
  `;
  console.log('after window  allowed =', afterWindow[0].allowed, 'remaining =', afterWindow[0].remaining);

  // 6. Concurrency: 20 parallel calls must leave hits at exactly 20.
  const concKey = `__conftest_conc_${Date.now()}`;
  await Promise.all(
    Array.from({ length: 20 }, () =>
      prisma.$queryRaw`SELECT * FROM rate_limit_hit(${concKey}, 1000, 60)`
    )
  );
  const concRow = await prisma.$queryRaw<{ hits: number }[]>`
    SELECT hits FROM rate_limit_buckets WHERE bucket_key = ${concKey}
  `;
  console.log('concurrent hits (expect 20) =', concRow[0].hits);

  // Cleanup.
  await prisma.$executeRawUnsafe(`DELETE FROM rate_limit_buckets WHERE bucket_key LIKE '__conftest%'`);
  console.log('cleanup done');
}

main()
  .catch((e) => {
    console.error('FAILED', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
