/**
 * Verifies the outbox's exclusive claim against the live database.
 *
 * The claim is the guarantee that a row is sent at most once, even when the
 * inline sender and the worker race for it. Two concurrent claims on the same
 * row must produce exactly one winner.
 *
 * Usage: npx tsx scripts/verify-outbox-claim.ts
 */
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';

const prisma = new PrismaClient();


async function main() {
  // A user to attach the row to.
  const user = await prisma.user.findFirst();
  if (!user) throw new Error('no seeded user found');

  const id = `__claim_${Date.now()}_${randomBytes(4).toString('hex')}`;

  await prisma.notificationOutbox.create({
    data: {
      id,
      eventType: 'CLAIM_TEST',
      idempotencyKey: `__claim_test_${id}`,
      recipientUserId: user.id,
      locale: 'ar',
      status: 'PENDING',
      subject: 'claim test',
      bodyHtml: 'ciphertext',
      bodyText: '',
      payloadIv: 'iv',
      payloadAuthTag: 'tag',
    },
  });

  // Two concurrent claims on the same row.
  const claim = async () => {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE notification_outbox
         SET status = 'SENDING', attempts = attempts + 1, updated_at = now()
       WHERE id = ${id} AND status = 'PENDING'
      RETURNING id
    `;
    return rows.length;
  };

  const [a, b] = await Promise.all([claim(), claim()]);
  console.log(`two concurrent claims -> ${a} and ${b} (expect exactly one 1 and one 0)`);
  if (!((a === 1 && b === 0) || (a === 0 && b === 1))) {
    throw new Error('EXCLUSIVE CLAIM VIOLATED');
  }

  // A third claim on the already-claimed row must lose.
  const third = await claim();
  console.log(`third claim on a claimed row -> ${third} (expect 0)`);
  if (third !== 0) throw new Error('A SENDING ROW WAS RE-CLAIMED');

  // The release must only affect SENDING rows.
  const released = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE notification_outbox
       SET status = 'PENDING', last_error = 'x', next_attempt_at = now(), updated_at = now()
     WHERE id = ${id} AND status = 'SENDING'
    RETURNING id
  `;
  console.log(`release of a SENDING row -> ${released.length} (expect 1)`);

  const releasedAgain = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE notification_outbox
       SET status = 'PENDING', last_error = 'x', next_attempt_at = now(), updated_at = now()
     WHERE id = ${id} AND status = 'SENDING'
    RETURNING id
  `;
  console.log(`second release of the same row -> ${releasedAgain.length} (expect 0)`);

  // 20 concurrent claims across 20 distinct rows must each win exactly once.
  const ids = Array.from(
    { length: 20 },
    (_, i) => `__claim_multi_${Date.now()}_${i}_${randomBytes(4).toString('hex')}`
  );
  await prisma.notificationOutbox.createMany({
    data: ids.map((rowId) => ({
      id: rowId,
      eventType: 'CLAIM_TEST',
      idempotencyKey: `__claim_test_${rowId}`,
      recipientUserId: user.id,
      locale: 'ar',
      status: 'PENDING' as const,
      subject: 'claim test',
      bodyHtml: 'ciphertext',
      bodyText: '',
      payloadIv: 'iv',
      payloadAuthTag: 'tag',
    })),
  });

  const claimOne = async (rowId: string) => {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE notification_outbox
         SET status = 'SENDING', attempts = attempts + 1, updated_at = now()
       WHERE id = ${rowId} AND status = 'PENDING'
      RETURNING id
    `;
    return rows.length;
  };

  const results = await Promise.all(ids.flatMap((rowId) => [claimOne(rowId), claimOne(rowId)]));
  const wins = results.reduce((sum, n) => sum + n, 0);
  console.log(`40 claims over 20 rows -> ${wins} wins (expect exactly 20)`);
  if (wins !== 20) throw new Error('EXCLUSIVE CLAIM VIOLATED UNDER CONCURRENCY');

  await prisma.notificationOutbox.deleteMany({
    where: { idempotencyKey: { startsWith: '__claim_test_' } },
  });
  console.log('cleanup done');
}

main()
  .catch((e) => {
    console.error('FAILED', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
