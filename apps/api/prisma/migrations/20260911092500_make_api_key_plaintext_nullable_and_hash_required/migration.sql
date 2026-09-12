-- DropIndex
DROP INDEX IF EXISTS "api_keys_key_idx";

-- AlterTable
ALTER TABLE "api_keys" ALTER COLUMN "key" DROP NOT NULL;
ALTER TABLE "api_keys" ALTER COLUMN "key_hash" SET NOT NULL;

-- Null out existing plaintext keys
UPDATE "api_keys" SET "key" = NULL;

-- AlterTable
ALTER TABLE "merchants" ALTER COLUMN "api_key" DROP NOT NULL;

-- Null out existing plaintext keys in merchants
UPDATE "merchants" SET "api_key" = NULL, "client_key" = NULL;
