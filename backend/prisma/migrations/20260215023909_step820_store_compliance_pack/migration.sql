-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AccountDeletionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "via" TEXT NOT NULL DEFAULT 'WEB',
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "ip" TEXT,
    "userAgent" TEXT,
    "notes" TEXT,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "processedAt" DATETIME
);
INSERT INTO "new_AccountDeletionRequest" (
    "id",
    "email",
    "via",
    "reason",
    "status",
    "ip",
    "userAgent",
    "notes",
    "requestedAt",
    "createdAt",
    "updatedAt",
    "processedAt"
)
SELECT
    "id",
    "email",
    'WEB' as "via",
    "message" as "reason",
    CASE
      WHEN "status" = 'PROCESSED' THEN 'DONE'
      WHEN "status" = 'RECEIVED' THEN 'REQUESTED'
      WHEN "status" IN ('REQUESTED', 'PROCESSING', 'DONE', 'REJECTED') THEN "status"
      ELSE 'REQUESTED'
    END as "status",
    "ip",
    "userAgent",
    NULL as "notes",
    COALESCE("createdAt", CURRENT_TIMESTAMP) as "requestedAt",
    COALESCE("createdAt", CURRENT_TIMESTAMP) as "createdAt",
    COALESCE("processedAt", "createdAt", CURRENT_TIMESTAMP) as "updatedAt",
    "processedAt"
FROM "AccountDeletionRequest";
DROP TABLE "AccountDeletionRequest";
ALTER TABLE "new_AccountDeletionRequest" RENAME TO "AccountDeletionRequest";
CREATE INDEX "AccountDeletionRequest_email_idx" ON "AccountDeletionRequest"("email");
CREATE INDEX "AccountDeletionRequest_requestedAt_idx" ON "AccountDeletionRequest"("requestedAt");
CREATE INDEX "AccountDeletionRequest_createdAt_idx" ON "AccountDeletionRequest"("createdAt");
CREATE INDEX "AccountDeletionRequest_status_idx" ON "AccountDeletionRequest"("status");
CREATE UNIQUE INDEX "AccountDeletionRequest_email_via_key" ON "AccountDeletionRequest"("email", "via");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
