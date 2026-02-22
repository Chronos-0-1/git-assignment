-- AlterTable
ALTER TABLE "UserSession" ADD COLUMN "accessExpiresAt" DATETIME;
ALTER TABLE "UserSession" ADD COLUMN "accessTokenHash" TEXT;
ALTER TABLE "UserSession" ADD COLUMN "ipHash" TEXT;
ALTER TABLE "UserSession" ADD COLUMN "refreshExpiresAt" DATETIME;
ALTER TABLE "UserSession" ADD COLUMN "refreshTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_accessTokenHash_key" ON "UserSession"("accessTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_refreshTokenHash_key" ON "UserSession"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "UserSession_accessExpiresAt_idx" ON "UserSession"("accessExpiresAt");

-- CreateIndex
CREATE INDEX "UserSession_refreshExpiresAt_idx" ON "UserSession"("refreshExpiresAt");

