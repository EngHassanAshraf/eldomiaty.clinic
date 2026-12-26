-- AlterTable: optional patient note on a payment request (e.g. transfer
-- reference). Nullable — existing rows are unaffected.
ALTER TABLE "payment_requests" ADD COLUMN "user_note" TEXT;
