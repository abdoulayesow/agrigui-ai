-- Phase B1 of the Profile / shared-phone split (Story 2.5).
-- A second Profile on a shared phone has no backing User (User.phoneNumber is
-- unique), so its child rows cannot satisfy the legacy `userId NOT NULL`. This
-- relaxes the 5 child `userId` columns to nullable and adds a profile-scoped
-- unique on UserCrop so crop dedup follows the new identity. Purely additive
-- (constraint relaxation + new unique) — replay-safe; legacy `userId` columns
-- are retained as a rollback path and dropped later in Phase B3.

-- DropForeignKey
ALTER TABLE "UserCrop" DROP CONSTRAINT "UserCrop_userId_fkey";

-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_userId_fkey";

-- DropForeignKey
ALTER TABLE "Referral" DROP CONSTRAINT "Referral_userId_fkey";

-- DropForeignKey
ALTER TABLE "DiagnosisEvent" DROP CONSTRAINT "DiagnosisEvent_userId_fkey";

-- DropForeignKey
ALTER TABLE "PriceAlert" DROP CONSTRAINT "PriceAlert_userId_fkey";

-- AlterTable
ALTER TABLE "UserCrop" ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Conversation" ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Referral" ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "DiagnosisEvent" ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PriceAlert" ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "UserCrop_profileId_cropId_key" ON "UserCrop"("profileId", "cropId");

-- AddForeignKey
ALTER TABLE "UserCrop" ADD CONSTRAINT "UserCrop_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlert" ADD CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
