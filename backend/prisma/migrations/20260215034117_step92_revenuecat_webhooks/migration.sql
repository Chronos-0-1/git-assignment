-- CreateTable
CREATE TABLE "SubscriptionEntitlement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appUserId" TEXT NOT NULL,
    "entitlementId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "productId" TEXT,
    "store" TEXT,
    "environment" TEXT,
    "expiresAt" DATETIME,
    "lastEventId" TEXT,
    "lastEventType" TEXT,
    "lastEventAt" DATETIME,
    "rawEvent" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AppUserAlias" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "alias" TEXT NOT NULL,
    "appUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "SubscriptionEntitlement_appUserId_idx" ON "SubscriptionEntitlement"("appUserId");

-- CreateIndex
CREATE INDEX "SubscriptionEntitlement_updatedAt_idx" ON "SubscriptionEntitlement"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionEntitlement_appUserId_entitlementId_key" ON "SubscriptionEntitlement"("appUserId", "entitlementId");

-- CreateIndex
CREATE UNIQUE INDEX "AppUserAlias_alias_key" ON "AppUserAlias"("alias");

-- CreateIndex
CREATE INDEX "AppUserAlias_appUserId_idx" ON "AppUserAlias"("appUserId");
