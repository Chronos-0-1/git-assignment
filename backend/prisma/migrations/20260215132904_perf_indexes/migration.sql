-- CreateIndex
CREATE INDEX "Article_status_createdAt_idx" ON "Article"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Article_createdAt_idx" ON "Article"("createdAt");

-- CreateIndex
CREATE INDEX "Magazine_status_featured_createdAt_idx" ON "Magazine"("status", "featured", "createdAt");

-- CreateIndex
CREATE INDEX "Magazine_createdAt_idx" ON "Magazine"("createdAt");
