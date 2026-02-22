-- CreateTable
CREATE TABLE "UserEntitlementSyncState" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "lockUntil" DATETIME,
    "lastSyncedAt" DATETIME,
    "lastAttemptAt" DATETIME,
    "cooldownUntil" DATETIME,
    "lastError" TEXT,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserEntitlementSyncState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "UserEntitlementSyncState_lockUntil_idx" ON "UserEntitlementSyncState"("lockUntil");

-- CreateIndex
CREATE INDEX "UserEntitlementSyncState_cooldownUntil_idx" ON "UserEntitlementSyncState"("cooldownUntil");

-- CreateIndex
CREATE INDEX "UserEntitlementSyncState_lastSyncedAt_idx" ON "UserEntitlementSyncState"("lastSyncedAt");
