-- DropIndex
DROP INDEX "Conversation_userId_idx";

-- DropIndex
DROP INDEX "MarketPrice_cropId_regionId_idx";

-- CreateIndex
CREATE INDEX "Conversation_userId_updatedAt_idx" ON "Conversation"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "MarketPrice_cropId_regionId_recordedAt_idx" ON "MarketPrice"("cropId", "regionId", "recordedAt");
