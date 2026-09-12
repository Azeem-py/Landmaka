-- AlterTable
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "environment" TEXT NOT NULL DEFAULT 'production';

-- AlterTable
ALTER TABLE "deliveries" ADD COLUMN IF NOT EXISTS "expected_otp" TEXT;

-- AlterTable
ALTER TABLE "platform_pricing" ADD COLUMN IF NOT EXISTS "is_lockdown_active" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform_pricing" ADD COLUMN IF NOT EXISTS "emergency_rate_limit_per_min" INTEGER NOT NULL DEFAULT 100;
