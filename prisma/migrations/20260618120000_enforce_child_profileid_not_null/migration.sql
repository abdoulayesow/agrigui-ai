-- DropForeignKey
ALTER TABLE "UserCrop" DROP CONSTRAINT "UserCrop_profileId_fkey";

-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_profileId_fkey";

-- DropForeignKey
ALTER TABLE "Referral" DROP CONSTRAINT "Referral_profileId_fkey";

-- DropForeignKey
ALTER TABLE "DiagnosisEvent" DROP CONSTRAINT "DiagnosisEvent_profileId_fkey";

-- DropForeignKey
ALTER TABLE "PriceAlert" DROP CONSTRAINT "PriceAlert_profileId_fkey";

-- AlterTable
ALTER TABLE "UserCrop" ALTER COLUMN "profileId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Conversation" ALTER COLUMN "profileId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Referral" ALTER COLUMN "profileId" SET NOT NULL;

-- AlterTable
ALTER TABLE "DiagnosisEvent" ALTER COLUMN "profileId" SET NOT NULL;

-- AlterTable
ALTER TABLE "PriceAlert" ALTER COLUMN "profileId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "UserCrop" ADD CONSTRAINT "UserCrop_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlert" ADD CONSTRAINT "PriceAlert_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

