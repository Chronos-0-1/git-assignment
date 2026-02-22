-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "contactEmail" TEXT,
    "subjectType" TEXT NOT NULL,
    "subjectIdHash" TEXT,
    "userId" TEXT,
    "includeDiagnostics" BOOLEAN NOT NULL DEFAULT false,
    "diagnostics" JSONB,
    "lastErrorCode" TEXT,
    "lastRequestId" TEXT,
    "adminNote" TEXT
);

-- CreateIndex
CREATE INDEX "SupportTicket_status_createdAt_idx" ON "SupportTicket"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SupportTicket_createdAt_idx" ON "SupportTicket"("createdAt");
