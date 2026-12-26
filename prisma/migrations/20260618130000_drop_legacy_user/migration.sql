-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_regionId_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_countryId_fkey";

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

-- DropIndex
DROP INDEX "UserCrop_userId_idx";

-- DropIndex
DROP INDEX "UserCrop_userId_cropId_key";

-- DropIndex
DROP INDEX "Conversation_userId_updatedAt_idx";

-- DropIndex
DROP INDEX "Referral_userId_idx";

-- DropIndex
DROP INDEX "DiagnosisEvent_userId_idx";

-- DropIndex
DROP INDEX "PriceAlert_userId_idx";

-- AlterTable
ALTER TABLE "UserCrop" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "Referral" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "DiagnosisEvent" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "PriceAlert" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "AccessRequest" DROP COLUMN "linkedUserId";

-- DropTable
DROP TABLE "User";

