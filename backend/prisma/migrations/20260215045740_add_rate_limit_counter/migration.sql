-- CreateTable
CREATE TABLE "RateLimitCounter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scope" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "windowStart" INTEGER NOT NULL,
    "windowSeconds" INTEGER NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "RateLimitCounter_scope_windowStart_idx" ON "RateLimitCounter"("scope", "windowStart");

-- CreateIndex
CREATE UNIQUE INDEX "RateLimitCounter_scope_keyHash_windowStart_windowSeconds_key" ON "RateLimitCounter"("scope", "keyHash", "windowStart", "windowSeconds");
