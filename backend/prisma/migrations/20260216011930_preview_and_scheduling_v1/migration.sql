/*
  Warnings:

  - You are about to drop the column `token` on the `ArticlePreviewToken` table. All the data in the column will be lost.
  - Added the required column `tokenHash` to the `ArticlePreviewToken` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ArticlePreviewToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" DATETIME,
    "actorRole" TEXT,
    "actorUserId" TEXT,
    CONSTRAINT "ArticlePreviewToken_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ArticlePreviewToken" ("actorRole", "actorUserId", "articleId", "createdAt", "expiresAt", "id", "tokenHash", "usedAt")
SELECT "actorRole", "actorUserId", "articleId", "createdAt", "expiresAt", "id", lower(hex(randomblob(32))), "usedAt"
FROM "ArticlePreviewToken";
DROP TABLE "ArticlePreviewToken";
ALTER TABLE "new_ArticlePreviewToken" RENAME TO "ArticlePreviewToken";
CREATE UNIQUE INDEX "ArticlePreviewToken_tokenHash_key" ON "ArticlePreviewToken"("tokenHash");
CREATE INDEX "ArticlePreviewToken_articleId_expiresAt_idx" ON "ArticlePreviewToken"("articleId", "expiresAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
