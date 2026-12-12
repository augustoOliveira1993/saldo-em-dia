ALTER TABLE "income_sources" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "expense_rules" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX "expense_rules_workspaceId_id_key" ON "expense_rules"("workspaceId", "id");

CREATE TABLE "income_source_revisions" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "incomeSourceId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "effectiveFrom" CHAR(7) NOT NULL,
    "name" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "expectedDay" INTEGER NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Salário',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "income_source_revisions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "income_source_revisions_workspaceId_incomeSourceId_fkey"
      FOREIGN KEY ("workspaceId", "incomeSourceId") REFERENCES "income_sources"("workspaceId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "expense_rule_revisions" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "expenseRuleId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "effectiveFrom" CHAR(7) NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "fundingType" "ExpenseFundingType" NOT NULL DEFAULT 'UNSPECIFIED',
    "fundingSourceId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "expense_rule_revisions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "expense_rule_revisions_workspaceId_expenseRuleId_fkey"
      FOREIGN KEY ("workspaceId", "expenseRuleId") REFERENCES "expense_rules"("workspaceId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "expense_rule_revisions_workspaceId_fundingSourceId_fkey"
      FOREIGN KEY ("workspaceId", "fundingSourceId") REFERENCES "income_sources"("workspaceId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "income_source_revisions_incomeSourceId_version_key"
  ON "income_source_revisions"("incomeSourceId", "version");
CREATE INDEX "income_source_revisions_workspaceId_incomeSourceId_effectiveFrom_version_idx"
  ON "income_source_revisions"("workspaceId", "incomeSourceId", "effectiveFrom", "version");
CREATE UNIQUE INDEX "expense_rule_revisions_expenseRuleId_version_key"
  ON "expense_rule_revisions"("expenseRuleId", "version");
CREATE INDEX "expense_rule_revisions_workspaceId_expenseRuleId_effectiveFrom_version_idx"
  ON "expense_rule_revisions"("workspaceId", "expenseRuleId", "effectiveFrom", "version");
CREATE INDEX "expense_rule_revisions_workspaceId_fundingSourceId_idx"
  ON "expense_rule_revisions"("workspaceId", "fundingSourceId");

INSERT INTO "income_source_revisions" (
  "id", "workspaceId", "incomeSourceId", "version", "effectiveFrom", "name",
  "expectedCents", "expectedDay", "category", "active", "createdBy", "createdAt"
)
SELECT 'legacy-income-' || source."id", source."workspaceId", source."id", 1,
  COALESCE((SELECT MIN(occurrence."competence") FROM "monthly_occurrences" occurrence
    WHERE occurrence."incomeSourceId" = source."id"), '0001-01'),
  source."name", source."expectedCents", source."expectedDay", source."category",
  source."active", 'migration', source."updatedAt"
FROM "income_sources" source;

INSERT INTO "expense_rule_revisions" (
  "id", "workspaceId", "expenseRuleId", "version", "effectiveFrom", "name",
  "category", "expectedCents", "dueDay", "fundingType", "fundingSourceId",
  "active", "createdBy", "createdAt"
)
SELECT 'legacy-expense-' || expense_rule."id", expense_rule."workspaceId", expense_rule."id", 1,
  COALESCE((SELECT MIN(occurrence."competence") FROM "monthly_occurrences" occurrence
    WHERE occurrence."expenseRuleId" = expense_rule."id"), '0001-01'),
  expense_rule."name", expense_rule."category", expense_rule."expectedCents", expense_rule."dueDay", expense_rule."fundingType",
  expense_rule."fundingSourceId", expense_rule."active", 'migration', expense_rule."updatedAt"
FROM "expense_rules" expense_rule;
