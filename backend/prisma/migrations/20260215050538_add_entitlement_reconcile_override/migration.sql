-- AlterTable
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "lastSyncedAt" DATETIME;
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "overrideActive" BOOLEAN;
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "overrideExpiresAt" DATETIME;
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "overrideNote" TEXT;
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "overrideUpdatedAt" DATETIME;
ALTER TABLE "SubscriptionEntitlement" ADD COLUMN "source" TEXT;

-- CreateTable
CREATE TABLE "EntitlementReconcileRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "mode" TEXT NOT NULL,
    "requestedBy" TEXT,
    "targetUserId" TEXT,
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "processed" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0
);

-- CreateIndex
CREATE INDEX "EntitlementReconcileRun_mode_startedAt_idx" ON "EntitlementReconcileRun"("mode", "startedAt");

-- CreateIndex
CREATE INDEX "EntitlementReconcileRun_targetUserId_startedAt_idx" ON "EntitlementReconcileRun"("targetUserId", "startedAt");
