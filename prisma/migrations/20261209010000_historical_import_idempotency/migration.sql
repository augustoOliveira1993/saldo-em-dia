ALTER TABLE "monthly_occurrences"
  ADD COLUMN "importSourceKey" TEXT,
  ADD COLUMN "importHash" TEXT;

CREATE UNIQUE INDEX "monthly_occurrences_workspaceId_importSourceKey_key"
  ON "monthly_occurrences"("workspaceId", "importSourceKey");
