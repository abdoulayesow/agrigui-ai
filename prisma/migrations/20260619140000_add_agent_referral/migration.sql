-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "referralCode" TEXT;

-- AlterTable
ALTER TABLE "AccessRequest" ADD COLUMN     "referredByCode" TEXT;

-- CreateTable
CREATE TABLE "AgentReferral" (
    "id" TEXT NOT NULL,
    "agentProfileId" TEXT NOT NULL,
    "referredProfileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentReferral_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgentReferral_referredProfileId_key" ON "AgentReferral"("referredProfileId");

-- CreateIndex
CREATE INDEX "AgentReferral_agentProfileId_idx" ON "AgentReferral"("agentProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_referralCode_key" ON "Profile"("referralCode");

-- AddForeignKey
ALTER TABLE "AgentReferral" ADD CONSTRAINT "AgentReferral_agentProfileId_fkey" FOREIGN KEY ("agentProfileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentReferral" ADD CONSTRAINT "AgentReferral_referredProfileId_fkey" FOREIGN KEY ("referredProfileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
