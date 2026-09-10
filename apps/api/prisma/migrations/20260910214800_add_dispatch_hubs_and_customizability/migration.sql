-- AlterTable
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "wallet_balance_ngn" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "contact_email" TEXT;
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "contact_phone" TEXT;
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "contact_person" TEXT;
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "category" TEXT DEFAULT '3PL Logistics';
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "last_used_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "dispatch_hubs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "corridor" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "confidence_score" DOUBLE PRECISION NOT NULL DEFAULT 0.95,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispatch_hubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "edge_gateways" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "endpoint" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPERATIONAL',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "edge_gateways_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "dispatch_hubs_code_key" ON "dispatch_hubs"("code");
