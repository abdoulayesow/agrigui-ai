-- CreateEnum
CREATE TYPE "AccessRequestState" AS ENUM ('WELCOME', 'NAME_ASKED', 'REGION_ASKED', 'CROPS_ASKED', 'ROLE_ASKED', 'PENDING', 'APPROVED', 'DENIED');

-- CreateTable
CREATE TABLE "AllowedPhone" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "note" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AllowedPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessRequest" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "displayName" TEXT,
    "name" TEXT,
    "countryId" TEXT,
    "regionName" TEXT,
    "crops" TEXT,
    "role" TEXT,
    "state" "AccessRequestState" NOT NULL DEFAULT 'WELCOME',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccessRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AllowedPhone_phoneNumber_key" ON "AllowedPhone"("phoneNumber");

-- CreateIndex
CREATE INDEX "AccessRequest_phoneNumber_state_idx" ON "AccessRequest"("phoneNumber", "state");

-- CreateIndex
CREATE INDEX "AccessRequest_state_idx" ON "AccessRequest"("state");
