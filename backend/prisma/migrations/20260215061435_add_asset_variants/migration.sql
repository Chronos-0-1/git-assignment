-- CreateTable
CREATE TABLE "AssetVariant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assetId" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER,
    "url" TEXT NOT NULL,
    "storageKey" TEXT,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssetVariant_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "AssetVariant_assetId_createdAt_idx" ON "AssetVariant"("assetId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVariant_assetId_format_width_key" ON "AssetVariant"("assetId", "format", "width");
