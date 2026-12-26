-- CreateTable
CREATE TABLE "FailedMessage" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "messageContent" TEXT NOT NULL,
    "errorType" TEXT NOT NULL,
    "errorMessage" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FailedMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FailedMessage_phoneNumber_idx" ON "FailedMessage"("phoneNumber");

-- CreateIndex
CREATE INDEX "FailedMessage_createdAt_idx" ON "FailedMessage"("createdAt");
