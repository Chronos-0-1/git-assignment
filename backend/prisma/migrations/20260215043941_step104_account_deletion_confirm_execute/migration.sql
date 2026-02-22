/*
  Warnings:

  - Added the required column `emailNorm` to the `AccountDeletionRequest` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "DeletionConfirmToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    CONSTRAINT "DeletionConfirmToken_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AccountDeletionRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccountDeletionAudit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT,
    "userId" TEXT,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detail" JSONB,
    CONSTRAINT "AccountDeletionAudit_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AccountDeletionRequest" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AccountDeletionAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AccountDeletionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "emailNorm" TEXT NOT NULL,
    "userId" TEXT,
    "via" TEXT NOT NULL DEFAULT 'WEB',
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "ip" TEXT,
    "userAgent" TEXT,
    "notes" TEXT,
    "confirmedAt" DATETIME,
    "executedAt" DATETIME,
    "lastError" TEXT,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "processedAt" DATETIME,
    CONSTRAINT "AccountDeletionRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AccountDeletionRequest" ("createdAt", "email", "emailNorm", "id", "ip", "notes", "processedAt", "reason", "requestedAt", "status", "updatedAt", "userAgent", "via") SELECT "createdAt", "email", lower(trim("email")), "id", "ip", "notes", "processedAt", "reason", "requestedAt", "status", "updatedAt", "userAgent", "via" FROM "AccountDeletionRequest";
DROP TABLE "AccountDeletionRequest";
ALTER TABLE "new_AccountDeletionRequest" RENAME TO "AccountDeletionRequest";
CREATE INDEX "AccountDeletionRequest_email_idx" ON "AccountDeletionRequest"("email");
CREATE INDEX "AccountDeletionRequest_emailNorm_requestedAt_idx" ON "AccountDeletionRequest"("emailNorm", "requestedAt");
CREATE INDEX "AccountDeletionRequest_userId_idx" ON "AccountDeletionRequest"("userId");
CREATE INDEX "AccountDeletionRequest_requestedAt_idx" ON "AccountDeletionRequest"("requestedAt");
CREATE INDEX "AccountDeletionRequest_createdAt_idx" ON "AccountDeletionRequest"("createdAt");
CREATE INDEX "AccountDeletionRequest_status_idx" ON "AccountDeletionRequest"("status");
CREATE UNIQUE INDEX "AccountDeletionRequest_emailNorm_via_key" ON "AccountDeletionRequest"("emailNorm", "via");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DeletionConfirmToken_tokenHash_key" ON "DeletionConfirmToken"("tokenHash");

-- CreateIndex
CREATE INDEX "DeletionConfirmToken_requestId_expiresAt_idx" ON "DeletionConfirmToken"("requestId", "expiresAt");

-- CreateIndex
CREATE INDEX "AccountDeletionAudit_userId_createdAt_idx" ON "AccountDeletionAudit"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AccountDeletionAudit_requestId_createdAt_idx" ON "AccountDeletionAudit"("requestId", "createdAt");
