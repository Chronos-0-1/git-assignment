-- AlterTable
ALTER TABLE "AccountDeletionRequest" ADD COLUMN "scheduledAt" DATETIME;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN "canceledAt" DATETIME;

-- CreateIndex
CREATE INDEX "AccountDeletionRequest_status_scheduledAt_idx" ON "AccountDeletionRequest"("status", "scheduledAt");
