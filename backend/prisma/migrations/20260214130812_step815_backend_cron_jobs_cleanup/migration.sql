-- CreateTable
CREATE TABLE "CronJobRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobName" TEXT NOT NULL,
    "windowKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "requestId" TEXT,
    "stats" JSONB,
    "error" TEXT
);

-- CreateIndex
CREATE INDEX "CronJobRun_jobName_startedAt_idx" ON "CronJobRun"("jobName", "startedAt");

-- CreateIndex
CREATE INDEX "CronJobRun_status_startedAt_idx" ON "CronJobRun"("status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CronJobRun_jobName_windowKey_key" ON "CronJobRun"("jobName", "windowKey");
