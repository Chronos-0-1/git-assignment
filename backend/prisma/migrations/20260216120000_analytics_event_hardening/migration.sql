-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AnalyticsEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subjectType" TEXT NOT NULL DEFAULT 'unknown',
    "subjectIdHash" TEXT,
    "name" TEXT NOT NULL,
    "properties" JSONB,
    "context" JSONB,
    "userAgent" TEXT,
    "userId" TEXT,
    "anonymousId" TEXT,
    "sessionId" TEXT,
    "platform" TEXT,
    "appVersion" TEXT,
    "route" TEXT,
    "referrer" TEXT,
    "articleSlug" TEXT,
    "props" JSONB,
    "requestId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnalyticsEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AnalyticsEvent" (
  "anonymousId",
  "appVersion",
  "articleSlug",
  "createdAt",
  "id",
  "name",
  "platform",
  "props",
  "referrer",
  "requestId",
  "route",
  "sessionId",
  "userId"
) SELECT
  "anonymousId",
  "appVersion",
  "articleSlug",
  "createdAt",
  "id",
  "name",
  "platform",
  "props",
  "referrer",
  "requestId",
  "route",
  "sessionId",
  "userId"
FROM "AnalyticsEvent";
DROP TABLE "AnalyticsEvent";
ALTER TABLE "new_AnalyticsEvent" RENAME TO "AnalyticsEvent";
CREATE INDEX "AnalyticsEvent_occurredAt_idx" ON "AnalyticsEvent"("occurredAt");
CREATE INDEX "AnalyticsEvent_name_occurredAt_idx" ON "AnalyticsEvent"("name", "occurredAt");
CREATE INDEX "AnalyticsEvent_subjectType_subjectIdHash_occurredAt_idx" ON "AnalyticsEvent"("subjectType", "subjectIdHash", "occurredAt");
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");
CREATE INDEX "AnalyticsEvent_name_createdAt_idx" ON "AnalyticsEvent"("name", "createdAt");
CREATE INDEX "AnalyticsEvent_userId_createdAt_idx" ON "AnalyticsEvent"("userId", "createdAt");
CREATE INDEX "AnalyticsEvent_anonymousId_createdAt_idx" ON "AnalyticsEvent"("anonymousId", "createdAt");
CREATE INDEX "AnalyticsEvent_articleSlug_createdAt_idx" ON "AnalyticsEvent"("articleSlug", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
