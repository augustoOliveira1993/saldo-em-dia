import { z } from "zod";

export const moneySchema = z
  .string()
  .regex(/^-?\d{1,14}\.\d{2}$/, "Use um valor decimal com duas casas.");
export const competenceSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const workspaceRoleSchema = z.enum(["OWNER", "EDITOR", "VIEWER"]);
export const occurrenceKindSchema = z.enum(["INCOME", "EXPENSE"]);
export const expenseFundingTypeSchema = z.enum(["UNSPECIFIED", "SHARED", "INCOME_SOURCE"]);
export const occurrenceStatusSchema = z.enum(["PLANNED", "PARTIAL", "SETTLED", "CANCELLED"]);
export const movementKindSchema = z.enum(["SETTLEMENT", "REVERSAL"]);

export const workspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  currency: z.literal("BRL"),
  timezone: z.string(),
  role: workspaceRoleSchema,
});

export const sessionSchema = z.object({
  actor: z.object({
    id: z.string(),
    name: z.string().nullable(),
    email: z.string().nullable(),
  }),
  workspaces: z.array(workspaceSchema),
  demoMode: z.boolean(),
});

export const occurrenceSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  kind: occurrenceKindSchema,
  competence: competenceSchema,
  description: z.string(),
  category: z.string().nullable(),
  expectedAmount: moneySchema.nullable(),
  expectedDate: dateSchema,
  fundingType: expenseFundingTypeSchema.nullable(),
  fundingSourceName: z.string().nullable(),
  settledAmount: moneySchema,
  remainingAmount: moneySchema.nullable(),
  status: occurrenceStatusSchema,
  recurring: z.boolean(),
  version: z.number().int().positive(),
});

export const incomeSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount: moneySchema,
  expectedDay: z.number().int().min(1).max(31),
  category: z.string(),
  active: z.boolean(),
  version: z.number().int().positive(),
  effectiveFrom: competenceSchema,
});

export const expenseRuleSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount: moneySchema,
  dueDay: z.number().int().min(1).max(31),
  category: z.string(),
  active: z.boolean(),
  version: z.number().int().positive(),
  effectiveFrom: competenceSchema,
  fundingType: expenseFundingTypeSchema,
  fundingSourceId: z.string().nullable(),
  fundingSourceName: z.string().nullable(),
});

export const recurrenceRulesSchema = z.object({
  incomes: z.array(incomeSourceSchema),
  expenses: z.array(expenseRuleSchema),
});

export const movementSchema = z.object({
  id: z.string(),
  occurrenceId: z.string(),
  description: z.string(),
  kind: movementKindSchema,
  signedAmount: moneySchema,
  settledOn: dateSchema,
  method: z.string().nullable(),
  note: z.string().nullable(),
  reason: z.string().nullable(),
  reversed: z.boolean(),
  createdAt: z.string().datetime(),
});

export const monthSummarySchema = z.object({
  workspaceId: z.string(),
  competence: competenceSchema,
  openingBalance: moneySchema,
  received: moneySchema,
  paid: moneySchema,
  availableNow: moneySchema,
  toReceive: moneySchema,
  toPay: moneySchema,
  projectedBalance: moneySchema,
  budgetIncome: moneySchema,
  budgetExpenses: moneySchema,
  budgetBalance: moneySchema,
  openOccurrences: z.number().int().nonnegative(),
  incompleteOccurrences: z.number().int().nonnegative(),
  asOf: dateSchema,
  monthStatus: z.enum(["OPEN", "CLOSED"]),
});

export const balancePointSchema = z.object({ date: dateSchema, balance: moneySchema });

export const monthForecastSchema = z.object({
  workspaceId: z.string(),
  competence: competenceSchema,
  today: dateSchema,
  /** Tudo o que segue em aberto até o fim do mês, inclusive de competências anteriores. */
  items: z.array(occurrenceSchema.extend({ overdue: z.boolean() })),
  overdue: z.object({
    count: z.number().int().nonnegative(),
    toPay: moneySchema,
    toReceive: moneySchema,
  }),
  /** Vazio em meses passados, que não têm o que projetar. */
  balance: z.array(balancePointSchema),
  lowestBalance: balancePointSchema.nullable(),
});

export const annualOverviewMovementSchema = z.object({
  id: z.string(),
  occurrenceId: z.string(),
  description: z.string(),
  occurrenceCompetence: competenceSchema,
  occurrenceKind: occurrenceKindSchema,
  kind: movementKindSchema,
  amount: moneySchema,
  settledOn: dateSchema,
  method: z.string().nullable(),
  note: z.string().nullable(),
  reason: z.string().nullable(),
  reversed: z.boolean(),
  createdAt: z.string().datetime(),
});

export const annualOverviewOccurrenceSchema = occurrenceSchema.extend({
  expenseRuleId: z.string().nullable(),
});

export const annualOverviewMonthSchema = z.object({
  summary: monthSummarySchema,
  netFlow: moneySchema,
  occurrences: z.array(annualOverviewOccurrenceSchema),
  movements: z.array(annualOverviewMovementSchema),
});

export const annualExpenseIncreaseSchema = z.object({
  expenseRuleId: z.string(),
  previousCompetence: competenceSchema,
  competence: competenceSchema,
  description: z.string(),
  category: z.string().nullable(),
  previousAmount: moneySchema,
  currentAmount: moneySchema,
  increaseAmount: moneySchema,
  increasePercent: z.number().nonnegative(),
});

export const annualOverviewSchema = z.object({
  year: z.number().int(),
  availableYears: z.array(z.number().int()),
  totals: z.object({
    received: moneySchema,
    paid: moneySchema,
    netFlow: moneySchema,
    availableBalance: moneySchema.nullable(),
    projectedBalance: moneySchema.nullable(),
    asOf: dateSchema.nullable(),
  }),
  months: z.array(annualOverviewMonthSchema),
  expenseIncreases: z.array(annualExpenseIncreaseSchema),
});

export const consolidatedSummarySchema = z.object({
  competence: competenceSchema,
  totals: z.object({ availableNow: moneySchema }),
  workspaces: z.array(
    z.object({
      workspaceId: z.string(),
      workspaceName: z.string(),
      availableNow: moneySchema,
      asOf: dateSchema,
    }),
  ),
});

export const historicalImportRowSchema = z.object({
  sourceSheet: z.string().min(1).max(80),
  sourceCell: z.string().min(1).max(20),
  competence: competenceSchema,
  kind: occurrenceKindSchema,
  description: z.string().min(1).max(80),
  category: z.string().max(40).nullable(),
  amount: moneySchema,
  expectedDate: dateSchema,
  settledAmount: moneySchema,
  settledOn: dateSchema.nullable(),
  fundingType: z.enum(["SHARED", "INCOME_SOURCE"]).optional(),
  fundingSourceId: z.string().optional(),
});

export const historicalImportRequestSchema = z.object({
  sourceFileName: z.string().min(1).max(255),
  rows: z.array(historicalImportRowSchema).min(1).max(200),
});

export const historicalImportResultSchema = z.object({
  created: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
});

export const pageInfoSchema = z.object({
  nextCursor: z.string().nullable(),
  hasNextPage: z.boolean(),
});

export const occurrenceListSchema = z.object({
  items: z.array(occurrenceSchema),
  pageInfo: pageInfoSchema,
});

export const occurrenceUrgencySchema = z.enum([
  "OVERDUE",
  "INCOMPLETE",
  "NEXT_DAYS",
  "LATER",
  "SETTLED",
  "CANCELLED",
]);

export const monthLedgerSchema = z.object({
  workspaceId: z.string(),
  competence: competenceSchema,
  kind: occurrenceKindSchema,
  today: dateSchema,
  monthStatus: z.enum(["OPEN", "CLOSED"]),
  items: z.array(occurrenceSchema.extend({ urgency: occurrenceUrgencySchema })),
  /** Só os grupos com lançamentos, na ordem em que pedem atenção. */
  groups: z.array(
    z.object({
      urgency: occurrenceUrgencySchema,
      count: z.number().int().positive(),
      /** Nulo quando não há o que somar: sem valor definido ou cancelados. */
      total: moneySchema.nullable(),
    }),
  ),
  totals: z.object({ expected: moneySchema, settled: moneySchema, open: moneySchema }),
  /** Atrasos de competências anteriores, que não aparecem em `items`. */
  earlierOverdue: z.object({ count: z.number().int().nonnegative(), total: moneySchema }),
});

const fundedBillsSchema = z.object({
  count: z.number().int().nonnegative(),
  /** Contas sem valor definido, que ficam fora de `total`. */
  incomplete: z.number().int().nonnegative(),
  total: moneySchema,
});

export const monthFundingSchema = z.object({
  workspaceId: z.string(),
  competence: competenceSchema,
  sources: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      /** Nulo quando a fonte não tem receita com valor neste mês. */
      income: z
        .object({ expected: moneySchema, received: moneySchema, status: occurrenceStatusSchema })
        .nullable(),
      bills: fundedBillsSchema,
      /** Receita prevista menos contas previstas; nulo sem receita. */
      remaining: moneySchema.nullable(),
    }),
  ),
  shared: fundedBillsSchema,
  unspecified: fundedBillsSchema,
});

export const movementListSchema = z.object({
  items: z.array(movementSchema),
  pageInfo: pageInfoSchema,
});

export const monthCashFlowSchema = z.object({
  workspaceId: z.string(),
  competence: competenceSchema,
  openingBalance: moneySchema,
  /** Recebimentos e pagamentos do mês, já descontados os estornos. */
  received: moneySchema,
  paid: moneySchema,
  closingBalance: moneySchema,
  /** Só os dias com movimentação, do mais antigo ao mais recente. */
  days: z.array(
    z.object({ date: dateSchema, balance: moneySchema, movements: z.array(movementSchema) }),
  ),
});

/** Soma mensal das recorrências ativas. */
export const recurrenceTotalsSchema = z.object({
  income: moneySchema,
  expenses: moneySchema,
  remaining: moneySchema,
});

export const apiProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string(),
  code: z.string(),
  requestId: z.string(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});

export type Money = z.infer<typeof moneySchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type OccurrenceKind = z.infer<typeof occurrenceKindSchema>;
export type ExpenseFundingType = z.infer<typeof expenseFundingTypeSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Occurrence = z.infer<typeof occurrenceSchema>;
export type IncomeSource = z.infer<typeof incomeSourceSchema>;
export type ExpenseRule = z.infer<typeof expenseRuleSchema>;
export type RecurrenceRules = z.infer<typeof recurrenceRulesSchema>;
export type Movement = z.infer<typeof movementSchema>;
export type MonthSummary = z.infer<typeof monthSummarySchema>;
export type MonthForecast = z.infer<typeof monthForecastSchema>;
export type AnnualOverview = z.infer<typeof annualOverviewSchema>;
export type ConsolidatedSummary = z.infer<typeof consolidatedSummarySchema>;
export type HistoricalImportRow = z.infer<typeof historicalImportRowSchema>;
export type HistoricalImportRequest = z.infer<typeof historicalImportRequestSchema>;
export type HistoricalImportResult = z.infer<typeof historicalImportResultSchema>;
export type OccurrenceList = z.infer<typeof occurrenceListSchema>;
export type OccurrenceUrgency = z.infer<typeof occurrenceUrgencySchema>;
export type MonthLedger = z.infer<typeof monthLedgerSchema>;
export type MonthFunding = z.infer<typeof monthFundingSchema>;
export type MonthCashFlow = z.infer<typeof monthCashFlowSchema>;
export type RecurrenceTotals = z.infer<typeof recurrenceTotalsSchema>;
export type MovementList = z.infer<typeof movementListSchema>;
export type ApiProblem = z.infer<typeof apiProblemSchema>;
