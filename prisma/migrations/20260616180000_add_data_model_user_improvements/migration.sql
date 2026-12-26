-- AlterTable: optional finer locality within the region
ALTER TABLE "User" ADD COLUMN "subLocation" TEXT;

-- AlterTable: link an access request to the user seeded from it (idempotency/audit)
ALTER TABLE "AccessRequest" ADD COLUMN "linkedUserId" TEXT;

-- AlterTable: structured region/crop on diagnosis events (region snapshot; crop when derivable)
ALTER TABLE "DiagnosisEvent" ADD COLUMN "regionId" TEXT;
ALTER TABLE "DiagnosisEvent" ADD COLUMN "cropId" TEXT;

-- CreateTable
CREATE TABLE "BuyerContact" (
    "id" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "cropId" TEXT,
    "userPhoneHash" TEXT,
    "regionName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuyerContact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiagnosisEvent_cropId_regionId_createdAt_idx" ON "DiagnosisEvent"("cropId", "regionId", "createdAt");

-- CreateIndex
CREATE INDEX "BuyerContact_buyerId_idx" ON "BuyerContact"("buyerId");

-- CreateIndex
CREATE INDEX "BuyerContact_cropId_idx" ON "BuyerContact"("cropId");

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerContact" ADD CONSTRAINT "BuyerContact_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "MarketplaceBuyer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerContact" ADD CONSTRAINT "BuyerContact_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE SET NULL ON UPDATE CASCADE;
