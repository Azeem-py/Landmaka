-- AlterTable
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "key_hash" TEXT;
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "key_prefix" TEXT;
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "last4" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "api_keys_key_hash_key" ON "api_keys"("key_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "deliveries_tracking_reference_idx" ON "deliveries"("tracking_reference");
