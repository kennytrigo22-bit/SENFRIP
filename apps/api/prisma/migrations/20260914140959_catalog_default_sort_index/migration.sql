-- CreateIndex
CREATE INDEX "Article_status_boostedUntil_lastBumpedAt_createdAt_idx" ON "Article"("status", "boostedUntil" DESC, "lastBumpedAt" DESC, "createdAt" DESC);
