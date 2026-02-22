-- CreateTable
CREATE TABLE "PushDevice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT,
    "appVersion" TEXT,
    "locale" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" DATETIME,
    CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PushCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB,
    "audience" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "scheduledAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "cursor" TEXT,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PushSendAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campaignId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "errorCode" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushSendAttempt_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "PushCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PushSendAttempt_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "PushDevice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PushDevice_tokenHash_idx" ON "PushDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "PushDevice_userId_updatedAt_idx" ON "PushDevice"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "PushDevice_revokedAt_updatedAt_idx" ON "PushDevice"("revokedAt", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_provider_token_key" ON "PushDevice"("provider", "token");

-- CreateIndex
CREATE INDEX "PushCampaign_status_scheduledAt_idx" ON "PushCampaign"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "PushCampaign_status_updatedAt_idx" ON "PushCampaign"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "PushSendAttempt_campaignId_createdAt_idx" ON "PushSendAttempt"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "PushSendAttempt_deviceId_createdAt_idx" ON "PushSendAttempt"("deviceId", "createdAt");
