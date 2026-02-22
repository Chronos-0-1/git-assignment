-- Add hashed preview token storage and revoke marker
ALTER TABLE "ArticlePreviewToken"
ADD COLUMN "tokenHash" TEXT;

ALTER TABLE "ArticlePreviewToken"
ADD COLUMN "revokedAt" TIMESTAMP(3);

-- Invalidate existing raw tokens during migration by replacing them with one-way random hashes.
UPDATE "ArticlePreviewToken"
SET "tokenHash" = md5("id" || '-' || now()::text || '-' || random()::text);

ALTER TABLE "ArticlePreviewToken"
ALTER COLUMN "tokenHash" SET NOT NULL;

DROP INDEX IF EXISTS "ArticlePreviewToken_token_key";

ALTER TABLE "ArticlePreviewToken"
DROP COLUMN "token";

CREATE UNIQUE INDEX "ArticlePreviewToken_tokenHash_key" ON "ArticlePreviewToken"("tokenHash");
