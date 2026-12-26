-- Phase A (additive): introduce PhoneAccount + Profile and nullable profileId
-- re-home targets on the per-person child tables. Nothing reads these yet; the
-- backfill + code cutover land in Phase B. See
-- docs/design/profile-shared-phone-split.md.

-- AlterTable
ALTER TABLE "UserCrop" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "Referral" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "DiagnosisEvent" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "PriceAlert" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "AccessRequest" ADD COLUMN     "linkedProfileId" TEXT;

-- CreateTable
CREATE TABLE "PhoneAccount" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "countryId" TEXT NOT NULL DEFAULT 'SN',
    "activeProfileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhoneAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "displayName" TEXT,
    "subLocation" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'farmer',
    "language" TEXT NOT NULL DEFAULT 'fr',
    "onboardingState" "OnboardingState" NOT NULL DEFAULT 'NEW',
    "regionId" TEXT,
    "remindersOptOut" BOOLEAN NOT NULL DEFAULT false,
    "lastReminderSentAt" TIMESTAMP(3),
    "weatherAlertsOptOut" BOOLEAN NOT NULL DEFAULT false,
    "lastWeatherAlertAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhoneAccount_phoneNumber_key" ON "PhoneAccount"("phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PhoneAccount_activeProfileId_key" ON "PhoneAccount"("activeProfileId");

-- CreateIndex
CREATE INDEX "PhoneAccount_countryId_idx" ON "PhoneAccount"("countryId");

-- CreateIndex
CREATE INDEX "Profile_accountId_idx" ON "Profile"("accountId");

-- CreateIndex
CREATE INDEX "Profile_regionId_idx" ON "Profile"("regionId");

-- CreateIndex
CREATE INDEX "UserCrop_profileId_idx" ON "UserCrop"("profileId");

-- CreateIndex
CREATE INDEX "Conversation_profileId_updatedAt_idx" ON "Conversation"("profileId", "updatedAt");

-- CreateIndex
CREATE INDEX "Referral_profileId_idx" ON "Referral"("profileId");

-- CreateIndex
CREATE INDEX "DiagnosisEvent_profileId_idx" ON "DiagnosisEvent"("profileId");

-- CreateIndex
CREATE INDEX "PriceAlert_profileId_idx" ON "PriceAlert"("profileId");

-- AddForeignKey
ALTER TABLE "PhoneAccount" ADD CONSTRAINT "PhoneAccount_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneAccount" ADD CONSTRAINT "PhoneAccount_activeProfileId_fkey" FOREIGN KEY ("activeProfileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "PhoneAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCrop" ADD CONSTRAINT "UserCrop_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlert" ADD CONSTRAINT "PriceAlert_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
