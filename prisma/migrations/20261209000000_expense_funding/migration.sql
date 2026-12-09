CREATE TYPE "ExpenseFundingType" AS ENUM ('UNSPECIFIED', 'SHARED', 'INCOME_SOURCE');

ALTER TABLE "expense_rules"
ADD COLUMN "fundingType" "ExpenseFundingType" NOT NULL DEFAULT 'UNSPECIFIED',
ADD COLUMN "fundingSourceId" TEXT;

ALTER TABLE "monthly_occurrences"
ADD COLUMN "fundingType" "ExpenseFundingType" NOT NULL DEFAULT 'UNSPECIFIED',
ADD COLUMN "fundingSourceId" TEXT;

CREATE INDEX "expense_rules_workspaceId_fundingSourceId_idx"
ON "expense_rules"("workspaceId", "fundingSourceId");

CREATE INDEX "monthly_occurrences_workspaceId_fundingSourceId_idx"
ON "monthly_occurrences"("workspaceId", "fundingSourceId");

CREATE UNIQUE INDEX "income_sources_workspaceId_id_key"
ON "income_sources"("workspaceId", "id");

ALTER TABLE "expense_rules"
ADD CONSTRAINT "expense_rules_workspaceId_fundingSourceId_fkey"
FOREIGN KEY ("workspaceId", "fundingSourceId") REFERENCES "income_sources"("workspaceId", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "monthly_occurrences"
ADD CONSTRAINT "monthly_occurrences_workspaceId_fundingSourceId_fkey"
FOREIGN KEY ("workspaceId", "fundingSourceId") REFERENCES "income_sources"("workspaceId", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;
