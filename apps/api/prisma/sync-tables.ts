import 'dotenv/config';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required for sync-tables.ts');
}

async function main() {
  const pool = new Pool({ connectionString });
  console.log('Synchronizing database schema safely for Phase 2...');

  try {
    // 1. Create Enums if not exists
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RESCHEDULED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "DeliveryFailureReason" AS ENUM ('COULD_NOT_LOCATE_ADDRESS', 'CUSTOMER_UNREACHABLE', 'CUSTOMER_UNAVAILABLE', 'RESTRICTED_ACCESS_GATE', 'OTHER');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // 2. Create deliveries table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "deliveries" (
        "id" TEXT NOT NULL,
        "merchant_id" TEXT NOT NULL,
        "location_id" TEXT,
        "tracking_reference" TEXT NOT NULL,
        "recipient_name" TEXT,
        "recipient_phone" TEXT,
        "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
        "is_baseline" BOOLEAN NOT NULL DEFAULT false,
        "call_attempts" INTEGER NOT NULL DEFAULT 0,
        "failure_reason" "DeliveryFailureReason",
        "transit_duration_minutes" INTEGER,
        "notes" TEXT,
        "dispatched_at" TIMESTAMP(3),
        "completed_at" TIMESTAMP(3),
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "deliveries_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "deliveries_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "deliveries_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE
      );
    `);

    await pool.query(`CREATE INDEX IF NOT EXISTS "deliveries_merchant_id_idx" ON "deliveries"("merchant_id");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "deliveries_is_baseline_idx" ON "deliveries"("is_baseline");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "deliveries_status_idx" ON "deliveries"("status");`);

    // 3. Create zones table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "zones" (
        "id" TEXT NOT NULL,
        "merchant_id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "boundary_geojson" TEXT NOT NULL,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "zones_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "zones_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);

    await pool.query(`CREATE INDEX IF NOT EXISTS "zones_merchant_id_idx" ON "zones"("merchant_id");`);

    // 4. Safe non-destructive column additions
    await pool.query(`ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "environment" TEXT NOT NULL DEFAULT 'production';`);
    await pool.query(`ALTER TABLE "deliveries" ADD COLUMN IF NOT EXISTS "expected_otp" TEXT;`);
    await pool.query(`ALTER TABLE "platform_pricing" ADD COLUMN IF NOT EXISTS "is_lockdown_active" BOOLEAN NOT NULL DEFAULT false;`);
    await pool.query(`ALTER TABLE "platform_pricing" ADD COLUMN IF NOT EXISTS "emergency_rate_limit_per_min" INTEGER NOT NULL DEFAULT 100;`);

    // 5. Customer Lite B2B2C Tables
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ConsentStatus" AS ENUM ('PENDING', 'GRANTED', 'REVOKED', 'EXPIRED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "customers" (
        "id" TEXT NOT NULL,
        "phone_number" TEXT NOT NULL,
        "email" TEXT,
        "full_name" TEXT,
        "avatar_url" TEXT,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "customers_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "customers_phone_number_key" UNIQUE ("phone_number"),
        CONSTRAINT "customers_email_key" UNIQUE ("email")
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customers_phone_number_idx" ON "customers"("phone_number");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customers_email_idx" ON "customers"("email");`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "customer_locations" (
        "id" TEXT NOT NULL,
        "customer_id" TEXT NOT NULL,
        "label" TEXT NOT NULL DEFAULT 'Home',
        "is_default" BOOLEAN NOT NULL DEFAULT false,
        "latitude" DOUBLE PRECISION NOT NULL,
        "longitude" DOUBLE PRECISION NOT NULL,
        "landmark_text" TEXT NOT NULL,
        "gate_description" TEXT,
        "unit_path" TEXT,
        "photo_url" TEXT,
        "delivery_notes" TEXT,
        "recipient_name" TEXT,
        "recipient_phone" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "customer_locations_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "customer_locations_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_locations_customer_id_idx" ON "customer_locations"("customer_id");`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "customer_consents" (
        "id" TEXT NOT NULL,
        "customer_id" TEXT NOT NULL,
        "merchant_id" TEXT NOT NULL,
        "customer_location_id" TEXT,
        "provisioned_location_id" TEXT,
        "status" "ConsentStatus" NOT NULL DEFAULT 'GRANTED',
        "scope" TEXT NOT NULL DEFAULT 'DELIVERY_LOCATION',
        "consent_token" TEXT,
        "channel" TEXT DEFAULT 'CHECKOUT_WIDGET',
        "invite_email" TEXT,
        "granted_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
        "revoked_at" TIMESTAMP(3),
        "expires_at" TIMESTAMP(3),
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "customer_consents_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "customer_consents_consent_token_key" UNIQUE ("consent_token"),
        CONSTRAINT "customer_consents_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "customer_consents_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "customer_consents_customer_location_id_fkey" FOREIGN KEY ("customer_location_id") REFERENCES "customer_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_consents_customer_id_idx" ON "customer_consents"("customer_id");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_consents_merchant_id_idx" ON "customer_consents"("merchant_id");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_consents_status_idx" ON "customer_consents"("status");`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "customer_otps" (
        "id" TEXT NOT NULL,
        "customer_id" TEXT,
        "identifier" TEXT NOT NULL,
        "code" TEXT NOT NULL,
        "expires_at" TIMESTAMP(3) NOT NULL,
        "consumed_at" TIMESTAMP(3),
        "attempts" INTEGER NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "customer_otps_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "customer_otps_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_otps_identifier_idx" ON "customer_otps"("identifier");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "customer_otps_code_idx" ON "customer_otps"("code");`);

    console.log('Database columns and Customer B2B2C tables synchronized successfully without data loss!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
