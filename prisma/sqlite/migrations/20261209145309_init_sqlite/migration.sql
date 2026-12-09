-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "issuer" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "email" TEXT,
    "displayName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "financial_workspaces" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'OWNER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memberships_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "memberships_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "opening_balances" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "amountCents" BIGINT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "opening_balances_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "income_sources" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "expectedDay" INTEGER NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Salário',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "income_sources_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "expense_rules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "fundingType" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
    "fundingSourceId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "expense_rules_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "expense_rules_workspaceId_fundingSourceId_fkey" FOREIGN KEY ("workspaceId", "fundingSourceId") REFERENCES "income_sources" ("workspaceId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "monthly_occurrences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "competence" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT,
    "expectedCents" BIGINT,
    "expectedDate" DATETIME NOT NULL,
    "incomeSourceId" TEXT,
    "expenseRuleId" TEXT,
    "fundingType" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
    "fundingSourceId" TEXT,
    "importSourceKey" TEXT,
    "importHash" TEXT,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "cancelledAt" DATETIME,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "monthly_occurrences_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "monthly_occurrences_incomeSourceId_fkey" FOREIGN KEY ("incomeSourceId") REFERENCES "income_sources" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "monthly_occurrences_workspaceId_fundingSourceId_fkey" FOREIGN KEY ("workspaceId", "fundingSourceId") REFERENCES "income_sources" ("workspaceId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "monthly_occurrences_expenseRuleId_fkey" FOREIGN KEY ("expenseRuleId") REFERENCES "expense_rules" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cash_movements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "occurrenceId" TEXT NOT NULL,
    "signedAmountCents" BIGINT NOT NULL,
    "settledOn" DATETIME NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'SETTLEMENT',
    "method" TEXT,
    "note" TEXT,
    "reason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "reversalOfId" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cash_movements_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "cash_movements_occurrenceId_fkey" FOREIGN KEY ("occurrenceId") REFERENCES "monthly_occurrences" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "cash_movements_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "cash_movements" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "month_closes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "competence" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "realizedClosingCents" BIGINT,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "closedAt" DATETIME,
    "closedBy" TEXT,
    "reopenedAt" DATETIME,
    "reopenedBy" TEXT,
    "reopenReason" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "month_closes_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL DEFAULT 'success',
    "details" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_events_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_issuer_subject_key" ON "accounts"("issuer", "subject");

-- CreateIndex
CREATE INDEX "memberships_accountId_idx" ON "memberships"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_workspaceId_accountId_key" ON "memberships"("workspaceId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "opening_balances_workspaceId_key" ON "opening_balances"("workspaceId");

-- CreateIndex
CREATE INDEX "income_sources_workspaceId_active_idx" ON "income_sources"("workspaceId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "income_sources_workspaceId_id_key" ON "income_sources"("workspaceId", "id");

-- CreateIndex
CREATE INDEX "expense_rules_workspaceId_active_idx" ON "expense_rules"("workspaceId", "active");

-- CreateIndex
CREATE INDEX "expense_rules_workspaceId_fundingSourceId_idx" ON "expense_rules"("workspaceId", "fundingSourceId");

-- CreateIndex
CREATE INDEX "monthly_occurrences_workspaceId_competence_kind_expectedDate_idx" ON "monthly_occurrences"("workspaceId", "competence", "kind", "expectedDate");

-- CreateIndex
CREATE INDEX "monthly_occurrences_workspaceId_expectedDate_idx" ON "monthly_occurrences"("workspaceId", "expectedDate");

-- CreateIndex
CREATE INDEX "monthly_occurrences_workspaceId_fundingSourceId_idx" ON "monthly_occurrences"("workspaceId", "fundingSourceId");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_occurrences_incomeSourceId_competence_key" ON "monthly_occurrences"("incomeSourceId", "competence");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_occurrences_expenseRuleId_competence_key" ON "monthly_occurrences"("expenseRuleId", "competence");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_occurrences_workspaceId_importSourceKey_key" ON "monthly_occurrences"("workspaceId", "importSourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "cash_movements_reversalOfId_key" ON "cash_movements"("reversalOfId");

-- CreateIndex
CREATE INDEX "cash_movements_workspaceId_settledOn_idx" ON "cash_movements"("workspaceId", "settledOn");

-- CreateIndex
CREATE INDEX "cash_movements_occurrenceId_settledOn_idx" ON "cash_movements"("occurrenceId", "settledOn");

-- CreateIndex
CREATE UNIQUE INDEX "cash_movements_workspaceId_idempotencyKey_key" ON "cash_movements"("workspaceId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "month_closes_workspaceId_competence_key" ON "month_closes"("workspaceId", "competence");

-- CreateIndex
CREATE INDEX "audit_events_workspaceId_createdAt_idx" ON "audit_events"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_events_requestId_idx" ON "audit_events"("requestId");
