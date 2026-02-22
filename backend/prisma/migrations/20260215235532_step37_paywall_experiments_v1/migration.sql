-- CreateTable
CREATE TABLE "Experiment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "env" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "description" TEXT,
    "variants" JSONB NOT NULL,
    "startedAt" DATETIME,
    "endedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ExperimentAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "env" TEXT NOT NULL,
    "experimentKey" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "Experiment_env_status_updatedAt_idx" ON "Experiment"("env", "status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Experiment_env_key_key" ON "Experiment"("env", "key");

-- CreateIndex
CREATE INDEX "ExperimentAssignment_env_experimentKey_variantId_idx" ON "ExperimentAssignment"("env", "experimentKey", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "ExperimentAssignment_env_experimentKey_subjectType_subjectId_key" ON "ExperimentAssignment"("env", "experimentKey", "subjectType", "subjectId");
