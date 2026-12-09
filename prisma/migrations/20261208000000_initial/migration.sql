CREATE TYPE "WorkspaceRole" AS ENUM ('OWNER', 'EDITOR', 'VIEWER');
CREATE TYPE "OccurrenceKind" AS ENUM ('INCOME', 'EXPENSE');
CREATE TYPE "MovementKind" AS ENUM ('SETTLEMENT', 'REVERSAL');
CREATE TYPE "MonthCloseStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "email" TEXT,
    "displayName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "financial_workspaces" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'BRL',
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "financial_workspaces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "role" "WorkspaceRole" NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "opening_balances" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "amountCents" BIGINT NOT NULL,
    "startDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "opening_balances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "income_sources" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "expectedDay" INTEGER NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Salário',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "income_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "expense_rules" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "expectedCents" BIGINT NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "expense_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "monthly_occurrences" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "kind" "OccurrenceKind" NOT NULL,
    "competence" CHAR(7) NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT,
    "expectedCents" BIGINT,
    "expectedDate" DATE NOT NULL,
    "incomeSourceId" TEXT,
    "expenseRuleId" TEXT,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "cancelledAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "monthly_occurrences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cash_movements" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "occurrenceId" TEXT NOT NULL,
    "signedAmountCents" BIGINT NOT NULL,
    "settledOn" DATE NOT NULL,
    "kind" "MovementKind" NOT NULL DEFAULT 'SETTLEMENT',
    "method" TEXT,
    "note" TEXT,
    "reason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "reversalOfId" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "month_closes" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "competence" CHAR(7) NOT NULL,
    "status" "MonthCloseStatus" NOT NULL DEFAULT 'OPEN',
    "realizedClosingCents" BIGINT,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "closedAt" TIMESTAMP(3),
    "closedBy" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenedBy" TEXT,
    "reopenReason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "month_closes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_events" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL DEFAULT 'success',
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "accounts_issuer_subject_key" ON "accounts"("issuer", "subject");
CREATE UNIQUE INDEX "memberships_workspaceId_accountId_key" ON "memberships"("workspaceId", "accountId");
CREATE INDEX "memberships_accountId_idx" ON "memberships"("accountId");
CREATE UNIQUE INDEX "opening_balances_workspaceId_key" ON "opening_balances"("workspaceId");
CREATE INDEX "income_sources_workspaceId_active_idx" ON "income_sources"("workspaceId", "active");
CREATE INDEX "expense_rules_workspaceId_active_idx" ON "expense_rules"("workspaceId", "active");
CREATE UNIQUE INDEX "monthly_occurrences_incomeSourceId_competence_key" ON "monthly_occurrences"("incomeSourceId", "competence");
CREATE UNIQUE INDEX "monthly_occurrences_expenseRuleId_competence_key" ON "monthly_occurrences"("expenseRuleId", "competence");
CREATE INDEX "monthly_occurrences_workspaceId_competence_kind_expectedDate_idx" ON "monthly_occurrences"("workspaceId", "competence", "kind", "expectedDate");
CREATE INDEX "monthly_occurrences_workspaceId_expectedDate_idx" ON "monthly_occurrences"("workspaceId", "expectedDate");
CREATE UNIQUE INDEX "cash_movements_reversalOfId_key" ON "cash_movements"("reversalOfId");
CREATE UNIQUE INDEX "cash_movements_workspaceId_idempotencyKey_key" ON "cash_movements"("workspaceId", "idempotencyKey");
CREATE INDEX "cash_movements_workspaceId_settledOn_idx" ON "cash_movements"("workspaceId", "settledOn");
CREATE INDEX "cash_movements_occurrenceId_settledOn_idx" ON "cash_movements"("occurrenceId", "settledOn");
CREATE UNIQUE INDEX "month_closes_workspaceId_competence_key" ON "month_closes"("workspaceId", "competence");
CREATE INDEX "audit_events_workspaceId_createdAt_idx" ON "audit_events"("workspaceId", "createdAt");
CREATE INDEX "audit_events_requestId_idx" ON "audit_events"("requestId");

ALTER TABLE "memberships" ADD CONSTRAINT "memberships_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "opening_balances" ADD CONSTRAINT "opening_balances_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_rules" ADD CONSTRAINT "expense_rules_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_occurrences" ADD CONSTRAINT "monthly_occurrences_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_occurrences" ADD CONSTRAINT "monthly_occurrences_incomeSourceId_fkey" FOREIGN KEY ("incomeSourceId") REFERENCES "income_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_occurrences" ADD CONSTRAINT "monthly_occurrences_expenseRuleId_fkey" FOREIGN KEY ("expenseRuleId") REFERENCES "expense_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_occurrenceId_fkey" FOREIGN KEY ("occurrenceId") REFERENCES "monthly_occurrences"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "cash_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "month_closes" ADD CONSTRAINT "month_closes_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "financial_workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
