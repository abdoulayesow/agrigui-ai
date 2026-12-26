-- CreateEnum
CREATE TYPE "BuyerKind" AS ENUM ('wholesaler', 'processor', 'exporter', 'cooperative', 'market');

-- CreateTable
CREATE TABLE "MarketplaceBuyer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "BuyerKind" NOT NULL,
    "regionId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "whatsappE164" TEXT NOT NULL,
    "note" TEXT,
    "volumeMinKg" INTEGER,
    "paymentTerms" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceBuyer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuyerOffering" (
    "id" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "pricePerKg" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuyerOffering_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceBuyer_phoneNumber_key" ON "MarketplaceBuyer"("phoneNumber");

-- CreateIndex
CREATE INDEX "MarketplaceBuyer_regionId_isActive_idx" ON "MarketplaceBuyer"("regionId", "isActive");

-- CreateIndex
CREATE INDEX "MarketplaceBuyer_countryCode_idx" ON "MarketplaceBuyer"("countryCode");

-- CreateIndex
CREATE INDEX "BuyerOffering_cropId_idx" ON "BuyerOffering"("cropId");

-- CreateIndex
CREATE UNIQUE INDEX "BuyerOffering_buyerId_cropId_key" ON "BuyerOffering"("buyerId", "cropId");

-- AddForeignKey
ALTER TABLE "MarketplaceBuyer" ADD CONSTRAINT "MarketplaceBuyer_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerOffering" ADD CONSTRAINT "BuyerOffering_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "MarketplaceBuyer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerOffering" ADD CONSTRAINT "BuyerOffering_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
