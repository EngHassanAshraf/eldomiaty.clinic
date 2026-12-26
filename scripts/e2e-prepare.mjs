// E2E test-data preparation for the Phase 3 admin flows.
//
// Creates clearly-tagged test data on the *current* DATABASE_URL:
//   - admin user      e2e-test-admin@eldomiaty-clinic.com (password: E2eTest123! — documented below)
//   - member user     e2e-test-member@eldomiaty-clinic.com (paid, recorded-access target)
//   - one paid file   title prefixed "e2e-test-" with full + preview PDFs in Storage
//   - two access-log rows for the member on that file
//
// Everything carries the `e2e-test-` marker so `scripts/e2e-cleanup.mjs`
// can remove it all (rows + storage objects). Run order:
//   1. node scripts/e2e-prepare.mjs        (this file)
//   2. manual/browser steps per the printed checklist
//   3. node scripts/e2e-cleanup.mjs
//
// Writes credentials + ids to .e2e-test.local.json (gitignored via .gitignore
// entry added by hand if missing — see cleanup notes). Never commit that file.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const TMP = "C:/Users/c-ha.ashraf/AppData/Local/Temp/opencode";

const ADMIN_EMAIL = "e2e-test-admin@eldomiaty-clinic.com";
const ADMIN_PASSWORD = "E2eTest123!";
const MEMBER_EMAIL = "e2e-test-member@eldomiaty-clinic.com";
const MEMBER_PASSWORD = "E2eTest123!";
const FILE_TITLE = "e2e-test-medical-file (delete me)";

const prisma = new PrismaClient();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
);
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "clinic-files";

async function upsertUser({ email, password, role, isPaid }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { role, isActive: true, isPaid, passwordHash },
    create: {
      name: email === ADMIN_EMAIL ? "E2E Test Admin" : "E2E Test Member",
      email,
      phone: "0100000000" + Math.floor(Math.random() * 90 + 10),
      emailVerified: true,
      phoneVerified: true,
      isActive: true,
      passwordHash,
      role,
      isPaid,
    },
  });
}

async function upload(path, filePath) {
  const data = readFileSync(filePath);
  const { error } = await supabase.storage.from(BUCKET).upload(path, data, {
    contentType: "application/pdf",
    upsert: true,
  });
  if (error) throw new Error(`upload ${path}: ${error.message}`);
  return path;
}

async function main() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY missing from env");
  }

  const admin = await upsertUser({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: "ADMIN", isPaid: false });
  const member = await upsertUser({ email: MEMBER_EMAIL, password: MEMBER_PASSWORD, role: "USER", isPaid: true });
  console.log("admin:", admin.id, ADMIN_EMAIL);
  console.log("member:", member.id, MEMBER_EMAIL);

  // Clean any previous run's file with the same marker title.
  const stale = await prisma.file.findMany({ where: { title: { startsWith: "e2e-test-" } }, select: { id: true, storagePath: true, previewStoragePath: true } });
  for (const f of stale) {
    await supabase.storage.from(BUCKET).remove([f.storagePath, ...(f.previewStoragePath ? [f.previewStoragePath] : [])]);
    await prisma.file.delete({ where: { id: f.id } });
  }

  const file = await prisma.file.create({
    data: {
      title: FILE_TITLE,
      description: "E2E test fixture — safe to delete.",
      storagePath: `pending/${randomUUID()}`,
      isPaidContent: true,
    },
  });

  const storagePath = await upload(`medical/${file.id}/e2e-test-full-v1.pdf`, `${TMP}/e2e-test-full-v1.pdf`);
  const previewStoragePath = await upload(`medical/${file.id}/preview.pdf`, `${TMP}/e2e-test-preview-v1.pdf`);

  const updated = await prisma.file.update({
    where: { id: file.id },
    data: { storagePath, previewStoragePath },
  });

  await prisma.medicalFileAccessLog.createMany({
    data: [
      { userId: member.id, fileId: file.id },
      { userId: member.id, fileId: file.id },
    ],
  });

  const manifest = {
    admin: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, id: admin.id },
    member: { email: MEMBER_EMAIL, password: MEMBER_PASSWORD, id: member.id },
    file: { id: updated.id, title: FILE_TITLE, storagePath, previewStoragePath },
    marker: "e2e-test-",
    bucket: BUCKET,
    note: "Local only. Delete after testing with scripts/e2e-cleanup.mjs. Do not commit.",
  };
  writeFileSync(".e2e-test.local.json", JSON.stringify(manifest, null, 2));
  console.log("\nfile:", updated.id, FILE_TITLE);
  console.log("wrote .e2e-test.local.json (credentials + ids)");
  console.log('\nManual checks:');
  console.log(`1. Login as admin (${ADMIN_EMAIL}) -> Dashboard -> Files -> Eye button opens the PDF (new tab).`);
  console.log('2. Edit the file row -> attach e2e-test-full-v2.pdf + e2e-test-preview-v2.pdf -> replace -> reopen, content changed.');
  console.log('3. History button on the row -> Access Logs filtered to this file (2 member views); "Show all logs" clears it.');
}

main()
  .catch((e) => { console.error("prepare failed:", e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
