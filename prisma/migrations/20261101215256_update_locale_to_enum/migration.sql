/*
  Warnings:

  - The `locale` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `data_type` on the `retention_policies` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/

-- 1. Create the new Enum types safely
CREATE TYPE "Locale" AS ENUM ('en', 'ar');
CREATE TYPE "RetentionDataType" AS ENUM ('MEDICAL_FILE', 'MEDICAL_FILE_ACCESS_LOG', 'AUDIT_LOG', 'NOTIFICATION_OUTBOX', 'RATE_LIMIT_BUCKET', 'AUTH_TOKEN');

-- 2. Alter retention_policies: Cast text to Enum safely
ALTER TABLE "retention_policies" 
  ALTER COLUMN "data_type" TYPE "RetentionDataType" USING "data_type"::"RetentionDataType",
  ALTER COLUMN "updated_at" DROP DEFAULT;

-- 3. Alter users: Drop the old default constraint first, then cast, then set new default
ALTER TABLE "users" 
  ALTER COLUMN "locale" DROP DEFAULT,
  ALTER COLUMN "locale" TYPE "Locale" USING COALESCE("locale", 'ar')::"Locale",
  ALTER COLUMN "locale" SET DEFAULT 'ar';

-- 4. Safely check and create the unique constraint index if it's missing
CREATE UNIQUE INDEX IF NOT EXISTS "retention_policies_data_type_key" ON "retention_policies"("data_type");
