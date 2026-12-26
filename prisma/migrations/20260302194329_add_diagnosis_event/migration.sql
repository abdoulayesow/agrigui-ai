-- CreateTable
CREATE TABLE "DiagnosisEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "diagnosisText" TEXT NOT NULL,
    "followUpAt" TIMESTAMP(3) NOT NULL,
    "followUpSentAt" TIMESTAMP(3),
    "feedbackResult" TEXT,
    "feedbackText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosisEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiagnosisEvent_userId_idx" ON "DiagnosisEvent"("userId");

-- CreateIndex
CREATE INDEX "DiagnosisEvent_followUpAt_idx" ON "DiagnosisEvent"("followUpAt");

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosisEvent" ADD CONSTRAINT "DiagnosisEvent_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
