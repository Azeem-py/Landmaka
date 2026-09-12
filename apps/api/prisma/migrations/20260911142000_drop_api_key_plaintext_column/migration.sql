-- DropIndex
DROP INDEX IF EXISTS "api_keys_key_key";

-- AlterTable
ALTER TABLE "api_keys" DROP COLUMN IF EXISTS "key";
