-- AlterEnum: Add 'tuber' to CropCategory (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'tuber'
        AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'CropCategory')
    ) THEN
        ALTER TYPE "CropCategory" ADD VALUE 'tuber';
    END IF;
END $$;

-- AlterEnum: Add 'COUNTRY_SET' to OnboardingState (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'COUNTRY_SET'
        AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'OnboardingState')
    ) THEN
        ALTER TYPE "OnboardingState" ADD VALUE 'COUNTRY_SET' AFTER 'NEW';
    END IF;
END $$;

-- CreateTable: Country (idempotent)
CREATE TABLE IF NOT EXISTS "Country" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "phonePrefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (idempotent)
CREATE UNIQUE INDEX IF NOT EXISTS "Country_name_key" ON "Country"("name");

-- Insert seed countries (required before FK constraints, idempotent)
INSERT INTO "Country" ("id", "name", "nameFr", "currency", "phonePrefix", "updatedAt")
VALUES
    ('SN', 'Senegal', 'Sénégal', 'XOF', '+221', NOW()),
    ('GN', 'Guinea', 'Guinée', 'GNF', '+224', NOW()),
    ('CI', 'Ivory Coast', 'Côte d''Ivoire', 'XOF', '+225', NOW())
ON CONFLICT ("id") DO NOTHING;

-- AlterTable: Add countryId to User with default 'SN' (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'User' AND column_name = 'countryId'
    ) THEN
        ALTER TABLE "User" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'SN';
    END IF;
END $$;

-- AlterTable: Add countryId to Region with default 'SN' (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'Region' AND column_name = 'countryId'
    ) THEN
        ALTER TABLE "Region" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'SN';
    END IF;
END $$;

-- DropIndex: Remove old unique constraint on Region.name (idempotent)
DROP INDEX IF EXISTS "Region_name_key";

-- CreateIndex: Compound unique on Region(name, countryId) (idempotent)
CREATE UNIQUE INDEX IF NOT EXISTS "Region_name_countryId_key" ON "Region"("name", "countryId");

-- CreateIndex (idempotent)
CREATE INDEX IF NOT EXISTS "User_countryId_idx" ON "User"("countryId");

-- CreateIndex (idempotent)
CREATE INDEX IF NOT EXISTS "Region_countryId_idx" ON "Region"("countryId");

-- AddForeignKey: User.countryId -> Country.id (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'User_countryId_fkey' AND table_name = 'User'
    ) THEN
        ALTER TABLE "User" ADD CONSTRAINT "User_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey: Region.countryId -> Country.id (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'Region_countryId_fkey' AND table_name = 'Region'
    ) THEN
        ALTER TABLE "Region" ADD CONSTRAINT "Region_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
