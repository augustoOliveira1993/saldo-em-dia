import type {
  MovementList,
  ConsolidatedSummary,
  HistoricalImportRequest,
  HistoricalImportResult,
  MonthCashFlow,
  MonthForecast,
  MonthFunding,
  MonthLedger,
  MonthSummary,
  AnnualOverview,
  IncomeSource as IncomeSourceContract,
  ExpenseRule as ExpenseRuleContract,
  Occurrence,
  OccurrenceList,
  Session,
  RecurrenceTotals,
} from "@saldo/contracts";
import type { ActorIdentity } from "../../../platform/auth/actor.js";
import type {
  CreateOccurrenceDto,
  CreateSourceDto,
  CreateExpenseRuleDto,
  CreateWorkspaceDto,
  CancelOccurrenceDto,
  OccurrenceQueryDto,
  UpdateExpenseRuleDto,
  UpdateIncomeSourceDto,
  UpdateOccurrenceDto,
  SettleOccurrenceDto,
} from "../infra/http/finance.dto.js";

export const FINANCE_REPOSITORY = Symbol("FINANCE_REPOSITORY");

export interface FinanceRepository {
  getSession(actor: ActorIdentity): Promise<Session>;
  getConsolidatedSummary(actor: ActorIdentity, competence: string): Promise<ConsolidatedSummary>;
  importHistorical(
    workspaceId: string,
    input: HistoricalImportRequest,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<HistoricalImportResult>;
  createWorkspace(
    actor: ActorIdentity,
    input: CreateWorkspaceDto,
    requestId: string,
  ): Promise<{ id: string; name: string }>;
  getSummary(workspaceId: string, competence: string): Promise<MonthSummary>;
  getMonthForecast(workspaceId: string, competence: string): Promise<MonthForecast>;
  getMonthCashFlow(workspaceId: string, competence: string): Promise<MonthCashFlow>;
  getRecurrenceTotals(workspaceId: string): Promise<RecurrenceTotals>;
  getMonthFunding(workspaceId: string, competence: string): Promise<MonthFunding>;
  getMonthLedger(
    workspaceId: string,
    competence: string,
    kind: "INCOME" | "EXPENSE",
  ): Promise<MonthLedger>;
  getAnnualOverview(workspaceId: string, year: number): Promise<AnnualOverview>;
  getAnnualExpenseIncreases(
    workspaceId: string,
    fromCompetence: string,
    toCompetence: string,
  ): Promise<AnnualOverview["expenseIncreases"]>;
  generateMonth(
    workspaceId: string,
    competence: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ created: number }>;
  listOccurrences(workspaceId: string, query: OccurrenceQueryDto): Promise<OccurrenceList>;
  createOccurrence(
    workspaceId: string,
    input: CreateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence>;
  updateOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: UpdateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence>;
  cancelOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: CancelOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence>;
  listRules(workspaceId: string): Promise<{
    incomes: IncomeSourceContract[];
    expenses: ExpenseRuleContract[];
  }>;
  updateIncomeSource(
    workspaceId: string,
    sourceId: string,
    input: UpdateIncomeSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<IncomeSourceContract>;
  updateExpenseRule(
    workspaceId: string,
    ruleId: string,
    input: UpdateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<ExpenseRuleContract>;
  createSource(
    workspaceId: string,
    input: CreateSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence>;
  createExpenseRule(
    workspaceId: string,
    input: CreateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence>;
  settle(
    workspaceId: string,
    occurrenceId: string,
    input: SettleOccurrenceDto,
    idempotencyKey: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<unknown>;
  listMovements(
    workspaceId: string,
    query: { month?: string; occurrenceId?: string; limit: number; cursor?: string },
  ): Promise<MovementList>;
  reverse(
    workspaceId: string,
    movementId: string,
    reason: string,
    idempotencyKey: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<unknown>;
  closeMonth(
    workspaceId: string,
    competence: string,
    confirmPending: boolean,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ competence: string; status: "CLOSED"; realizedClosingBalance: string }>;
  reopenMonth(
    workspaceId: string,
    competence: string,
    reason: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ competence: string; status: "OPEN"; affectedMonths: string[] }>;
}
