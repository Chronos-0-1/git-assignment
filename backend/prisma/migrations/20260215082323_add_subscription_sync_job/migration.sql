-- CreateTable
CREATE TABLE "SubscriptionSyncJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "appUserId" TEXT NOT NULL,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRunAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "lockedAt" DATETIME,
    "processedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "SubscriptionSyncJob_provider_status_nextRunAt_idx" ON "SubscriptionSyncJob"("provider", "status", "nextRunAt");

-- CreateIndex
CREATE INDEX "SubscriptionSyncJob_userId_updatedAt_idx" ON "SubscriptionSyncJob"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionSyncJob_provider_appUserId_key" ON "SubscriptionSyncJob"("provider", "appUserId");
