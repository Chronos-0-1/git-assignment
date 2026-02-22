-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Magazine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "templateKey" TEXT NOT NULL,
    "themeKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "sections" JSONB,
    "coverAssetId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Magazine_coverAssetId_fkey" FOREIGN KEY ("coverAssetId") REFERENCES "Asset" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Magazine" ("coverAssetId", "createdAt", "featured", "id", "sections", "slug", "subtitle", "templateKey", "themeKey", "title", "updatedAt") SELECT "coverAssetId", "createdAt", "featured", "id", "sections", "slug", "subtitle", "templateKey", "themeKey", "title", "updatedAt" FROM "Magazine";
DROP TABLE "Magazine";
ALTER TABLE "new_Magazine" RENAME TO "Magazine";
CREATE UNIQUE INDEX "Magazine_slug_key" ON "Magazine"("slug");
CREATE INDEX "Magazine_featured_idx" ON "Magazine"("featured");
CREATE INDEX "Magazine_status_idx" ON "Magazine"("status");
CREATE INDEX "Magazine_coverAssetId_idx" ON "Magazine"("coverAssetId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
