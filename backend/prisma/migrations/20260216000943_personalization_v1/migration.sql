-- CreateTable
CREATE TABLE "ReadingState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL,
    "readCount" INTEGER NOT NULL DEFAULT 1,
    "progress" REAL,
    "completedAt" DATETIME,
    CONSTRAINT "ReadingState_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PersonalizationPreference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "optOut" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "ReadingState_subjectType_subjectId_lastSeenAt_idx" ON "ReadingState"("subjectType", "subjectId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "ReadingState_articleId_lastSeenAt_idx" ON "ReadingState"("articleId", "lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingState_subjectType_subjectId_articleId_key" ON "ReadingState"("subjectType", "subjectId", "articleId");

-- CreateIndex
CREATE INDEX "PersonalizationPreference_updatedAt_idx" ON "PersonalizationPreference"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalizationPreference_subjectType_subjectId_key" ON "PersonalizationPreference"("subjectType", "subjectId");
