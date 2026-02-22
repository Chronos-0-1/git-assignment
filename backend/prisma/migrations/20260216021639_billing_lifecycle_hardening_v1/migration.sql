-- CreateTable
CREATE TABLE "BillingCustomer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "rcAppUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BillingCustomer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BillingEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT NOT NULL,
    "eventType" TEXT,
    "providerEventId" TEXT,
    "rcAppUserId" TEXT,
    "userId" TEXT,
    "wasActive" BOOLEAN,
    "isActive" BOOLEAN,
    "expiresAt" DATETIME,
    "productId" TEXT,
    "entitlementId" TEXT,
    "source" TEXT NOT NULL,
    "note" TEXT,
    CONSTRAINT "BillingEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingCustomer_userId_key" ON "BillingCustomer"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingCustomer_rcAppUserId_key" ON "BillingCustomer"("rcAppUserId");

-- CreateIndex
CREATE INDEX "BillingCustomer_rcAppUserId_idx" ON "BillingCustomer"("rcAppUserId");

-- CreateIndex
CREATE INDEX "BillingEvent_createdAt_idx" ON "BillingEvent"("createdAt");

-- CreateIndex
CREATE INDEX "BillingEvent_userId_createdAt_idx" ON "BillingEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BillingEvent_provider_providerEventId_idx" ON "BillingEvent"("provider", "providerEventId");

-- CreateIndex
CREATE INDEX "BillingEvent_rcAppUserId_createdAt_idx" ON "BillingEvent"("rcAppUserId", "createdAt");
