-- CreateTable
CREATE TABLE "AuthMagicLinkRequestLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "ipHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "AuthMagicLinkRequestLog_email_createdAt_idx" ON "AuthMagicLinkRequestLog"("email", "createdAt");

-- CreateIndex
CREATE INDEX "AuthMagicLinkRequestLog_ipHash_createdAt_idx" ON "AuthMagicLinkRequestLog"("ipHash", "createdAt");
