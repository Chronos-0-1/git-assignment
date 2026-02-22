-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN "appUserId" TEXT;
ALTER TABLE "WebhookEvent" ADD COLUMN "eventType" TEXT;
ALTER TABLE "WebhookEvent" ADD COLUMN "summary" TEXT;
ALTER TABLE "WebhookEvent" ADD COLUMN "userId" TEXT;

-- CreateIndex
CREATE INDEX "WebhookEvent_provider_receivedAt_idx" ON "WebhookEvent"("provider", "receivedAt");

-- CreateIndex
CREATE INDEX "WebhookEvent_provider_appUserId_idx" ON "WebhookEvent"("provider", "appUserId");

-- CreateIndex
CREATE INDEX "WebhookEvent_provider_userId_idx" ON "WebhookEvent"("provider", "userId");
