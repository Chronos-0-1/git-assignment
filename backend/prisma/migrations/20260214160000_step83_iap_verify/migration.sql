-- AlterTable
ALTER TABLE "IapTransaction" ADD COLUMN "error" TEXT;
ALTER TABLE "IapTransaction" ADD COLUMN "expiresAt" DATETIME;
ALTER TABLE "IapTransaction" ADD COLUMN "purchaseDate" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_IapProduct" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "storeProductId" TEXT NOT NULL,
    "productType" TEXT NOT NULL DEFAULT 'SUBSCRIPTION',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_IapProduct" ("active", "createdAt", "description", "id", "key", "platform", "storeProductId", "title", "updatedAt") SELECT "active", "createdAt", "description", "id", "key", "platform", "storeProductId", "title", "updatedAt" FROM "IapProduct";
DROP TABLE "IapProduct";
ALTER TABLE "new_IapProduct" RENAME TO "IapProduct";
CREATE UNIQUE INDEX "IapProduct_key_key" ON "IapProduct"("key");
CREATE INDEX "IapProduct_active_idx" ON "IapProduct"("active");
CREATE UNIQUE INDEX "IapProduct_platform_storeProductId_key" ON "IapProduct"("platform", "storeProductId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "IapTransaction_platform_transactionId_key" ON "IapTransaction"("platform", "transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "IapTransaction_platform_purchaseToken_key" ON "IapTransaction"("platform", "purchaseToken");
