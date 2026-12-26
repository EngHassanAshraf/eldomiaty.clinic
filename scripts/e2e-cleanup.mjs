// Removes everything scripts/e2e-prepare.mjs created:
// storage objects, the tagged file (+ its access logs via cascade), and
// both tagged users. Reads ids from .e2e-test.local.json when present,
// otherwise falls back to the e2e-test- markers.
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync, unlinkSync } from "node:fs";

const prisma = new PrismaClient();
const manifestPath = ".e2e-test.local.json";
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const BUCKET = manifest?.bucket || process.env.SUPABASE_STORAGE_BUCKET || "clinic-files";

async function main() {
  const files = manifest?.file?.id
    ? await prisma.file.findMany({ where: { id: manifest.file.id }, select: { id: true, storagePath: true, previewStoragePath: true } })
    : await prisma.file.findMany({ where: { title: { startsWith: "e2e-test-" } }, select: { id: true, storagePath: true, previewStoragePath: true } });

  for (const f of files) {
    const paths = [f.storagePath, ...(f.previewStoragePath ? [f.previewStoragePath] : [])];
    await supabase.storage.from(BUCKET).remove(paths).catch(() => {});
    await prisma.file.delete({ where: { id: f.id } }); // access logs cascade
    console.log("deleted file:", f.id);
  }

  const emails = [manifest?.admin?.email, manifest?.member?.email].filter(Boolean);
  const users = emails.length
    ? await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true } })
    : await prisma.user.findMany({ where: { email: { startsWith: "e2e-test-" } }, select: { id: true, email: true } });

  for (const u of users) {
    await prisma.user.delete({ where: { id: u.id } });
    console.log("deleted user:", u.email);
  }

  if (existsSync(manifestPath)) unlinkSync(manifestPath);
  console.log("cleanup done.");
}

main()
  .catch((e) => { console.error("cleanup failed:", e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
