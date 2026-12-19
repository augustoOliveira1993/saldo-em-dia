import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  AnnualOverview,
  ConsolidatedSummary,
  HistoricalImportRequest,
  HistoricalImportResult,
  MovementList,
  MonthCashFlow,
  MonthForecast,
  MonthFunding,
  MonthLedger,
  MonthSummary,
  RecurrenceTotals,
  IncomeSource as IncomeSourceContract,
  ExpenseRule as ExpenseRuleContract,
  Occurrence,
  OccurrenceList,
  OccurrenceUrgency,
  Session,
} from "@saldo/contracts";
import type {
  CashMovement,
  MonthlyOccurrence,
  PrismaClient,
} from "../../../../generated/prisma/client.js";
import {
  ExpenseFundingType,
  MonthCloseStatus,
  MovementKind,
  OccurrenceKind,
  Prisma,
} from "../../../../generated/prisma/client.js";
import type { ActorIdentity } from "../../../../platform/auth/actor.js";
import type { AppEnvironment } from "../../../../platform/config/config.module.js";
import { PrismaService } from "../../../../platform/database/prisma.service.js";
import {
  dateInTimezone,
  dateOnlyToUtc,
  dayForCompetence,
  monthEnd,
  monthStart,
  addMonths,
  centsToMoney,
  parseMoneyToCents,
} from "../../domain/money.js";
import { lowestBalance, projectBalance } from "../../domain/forecast.js";
import {
  isOverdue,
  occurrenceStatus,
  occurrenceUrgency,
  residualCentsFor,
  serializeOccurrence,
  settledCentsFor,
  type OccurrenceWithMovements,
} from "../../domain/occurrence.js";
import type { FinanceRepository } from "../../application/finance-repository.port.js";
import type {
  CreateExpenseRuleDto,
  CreateOccurrenceDto,
  CreateSourceDto,
  CreateWorkspaceDto,
  CancelOccurrenceDto,
  OccurrenceQueryDto,
  SettleOccurrenceDto,
  UpdateExpenseRuleDto,
  UpdateIncomeSourceDto,
  UpdateOccurrenceDto,
} from "../http/finance.dto.js";

type FinanceClient = PrismaClient | Prisma.TransactionClient;
type ComparableExpenseOccurrence = Pick<
  MonthlyOccurrence,
  "competence" | "expenseRuleId" | "expectedCents" | "cancelledAt" | "description" | "category"
>;

function compareExpenseOccurrences(
  baseOccurrences: readonly ComparableExpenseOccurrence[],
  comparedOccurrences: readonly ComparableExpenseOccurrence[],
): AnnualOverview["expenseIncreases"] {
  const baseByRule = new Map<string, ComparableExpenseOccurrence>();
  for (const occurrence of baseOccurrences) {
    if (!occurrence.expenseRuleId || occurrence.expectedCents === null || occurrence.cancelledAt) {
      continue;
    }
    baseByRule.set(occurrence.expenseRuleId, occurrence);
  }

  const increases: AnnualOverview["expenseIncreases"] = [];
  for (const occurrence of comparedOccurrences) {
    if (!occurrence.expenseRuleId || occurrence.expectedCents === null || occurrence.cancelledAt) {
      continue;
    }
    const base = baseByRule.get(occurrence.expenseRuleId);
    if (!base || base.expectedCents === null || occurrence.expectedCents <= base.expectedCents) {
      continue;
    }
    const increaseCents = occurrence.expectedCents - base.expectedCents;
    increases.push({
      expenseRuleId: occurrence.expenseRuleId,
      previousCompetence: base.competence,
      competence: occurrence.competence,
      description: occurrence.description,
      category: occurrence.category,
      previousAmount: centsToMoney(base.expectedCents),
      currentAmount: centsToMoney(occurrence.expectedCents),
      increaseAmount: centsToMoney(increaseCents),
      increasePercent: Number((increaseCents * 10_000n) / base.expectedCents) / 100,
    });
  }

  return increases.sort((first, second) =>
    first.description.localeCompare(second.description, "pt-BR"),
  );
}

@Injectable()
export class PrismaFinanceRepository implements FinanceRepository {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<AppEnvironment, true>,
  ) {}

  async getSession(actor: ActorIdentity): Promise<Session> {
    const memberships = await this.prisma.membership.findMany({
      where: { accountId: actor.id },
      include: { workspace: true },
      orderBy: { createdAt: "asc" },
    });
    return {
      actor: { id: actor.id, name: actor.name, email: actor.email },
      workspaces: memberships.map((membership) => ({
        id: membership.workspace.id,
        name: membership.workspace.name,
        currency: "BRL",
        timezone: membership.workspace.timezone,
        role: membership.role,
      })),
      demoMode: this.config.get("AUTH_MODE", { infer: true }) === "demo",
    };
  }

  async createWorkspace(
    actor: ActorIdentity,
    input: CreateWorkspaceDto,
    requestId: string,
  ): Promise<{ id: string; name: string }> {
    const startDate = input.startDate ?? dateInTimezone(new Date(), "America/Sao_Paulo");
    return this.prisma.$transaction(async (tx) => {
      const workspace = await tx.financialWorkspace.create({
        data: {
          name: input.name.trim(),
          memberships: { create: { accountId: actor.id, role: "OWNER" } },
          openingBalance: {
            create: {
              amountCents: this.moneyCents(input.openingBalance),
              startDate: dateOnlyToUtc(startDate),
            },
          },
        },
        select: { id: true, name: true },
      });
      await this.audit(tx, workspace.id, actor.id, "workspace.created", workspace.id, requestId);
      return workspace;
    });
  }

  async getSummary(workspaceId: string, competence: string): Promise<MonthSummary> {
    return this.calculateSummary(this.prisma, workspaceId, competence);
  }

  async getMonthForecast(workspaceId: string, competence: string): Promise<MonthForecast> {
    const workspace = await this.prisma.financialWorkspace.findUnique({
      where: { id: workspaceId },
      select: { timezone: true },
    });
    if (!workspace) throw new NotFoundException("Espaço financeiro não encontrado.");

    const today = dateInTimezone(new Date(), workspace.timezone);
    const [summary, rows] = await Promise.all([
      this.calculateSummary(this.prisma, workspaceId, competence),
      this.prisma.monthlyOccurrence.findMany({
        where: {
          workspaceId,
          competence: { lte: competence },
          expectedDate: { lte: monthEnd(competence) },
          cancelledAt: null,
        },
        include: { movements: true, fundingSource: { select: { name: true } } },
        orderBy: [{ expectedDate: "asc" }, { id: "asc" }],
      }),
    ]);

    let overdueCount = 0;
    let overdueToPayCents = 0n;
    let overdueToReceiveCents = 0n;
    const items: MonthForecast["items"] = [];
    const entries: { date: string; signedCents: bigint }[] = [];
    for (const row of rows as OccurrenceWithMovements[]) {
      const residual = residualCentsFor(row);
      if (residual === 0n) continue;
      const item = serializeOccurrence(row);
      const overdue = isOverdue(row, today);
      items.push({ ...item, overdue });
      if (residual === null) continue;
      const isIncome = row.kind === OccurrenceKind.INCOME;
      entries.push({ date: item.expectedDate, signedCents: isIncome ? residual : -residual });
      if (!overdue) continue;
      overdueCount += 1;
      if (isIncome) overdueToReceiveCents += residual;
      else overdueToPayCents += residual;
    }

    const firstDay = `${competence}-01`;
    const points =
      competence < today.slice(0, 7)
        ? []
        : projectBalance(
            this.moneyCents(summary.availableNow),
            summary.asOf,
            today > firstDay ? today : firstDay,
            entries,
          );
    const lowest = lowestBalance(points);
    const serializePoint = (point: { date: string; balanceCents: bigint }) => ({
      date: point.date,
      balance: centsToMoney(point.balanceCents),
    });
    return {
      workspaceId,
      competence,
      today,
      items,
      overdue: {
        count: overdueCount,
        toPay: centsToMoney(overdueToPayCents),
        toReceive: centsToMoney(overdueToReceiveCents),
      },
      balance: points.map(serializePoint),
      lowestBalance: lowest ? serializePoint(lowest) : null,
    };
  }

  async getMonthCashFlow(workspaceId: string, competence: string): Promise<MonthCashFlow> {
    const [summary, rows] = await Promise.all([
      this.calculateSummary(this.prisma, workspaceId, competence),
      this.prisma.cashMovement.findMany({
        where: {
          workspaceId,
          settledOn: { gte: monthStart(competence), lte: monthEnd(competence) },
        },
        include: { occurrence: true, reversedBy: true },
        orderBy: [{ settledOn: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      }),
    ]);

    let balanceCents = this.moneyCents(summary.openingBalance);
    const days: MonthCashFlow["days"] = [];
    for (const row of rows) {
      const movement = this.serializeMovement(row);
      balanceCents += row.signedAmountCents;
      const balance = centsToMoney(balanceCents);
      const day = days.at(-1);
      if (day?.date === movement.settledOn) {
        day.movements.push(movement);
        day.balance = balance;
      } else {
        days.push({ date: movement.settledOn, balance, movements: [movement] });
      }
    }
    return {
      workspaceId,
      competence,
      openingBalance: summary.openingBalance,
      received: summary.received,
      paid: summary.paid,
      closingBalance: centsToMoney(balanceCents),
      days,
    };
  }

  async getRecurrenceTotals(workspaceId: string): Promise<RecurrenceTotals> {
    const where = { workspaceId, active: true };
    const [incomes, expenses] = await Promise.all([
      this.prisma.incomeSource.findMany({ where, select: { expectedCents: true } }),
      this.prisma.expenseRule.findMany({ where, select: { expectedCents: true } }),
    ]);
    const sum = (rules: { expectedCents: bigint }[]) =>
      rules.reduce((total, rule) => total + rule.expectedCents, 0n);
    const incomeCents = sum(incomes);
    const expensesCents = sum(expenses);
    return {
      income: centsToMoney(incomeCents),
      expenses: centsToMoney(expensesCents),
      remaining: centsToMoney(incomeCents - expensesCents),
    };
  }

  async getMonthFunding(workspaceId: string, competence: string): Promise<MonthFunding> {
    const rows = await this.prisma.monthlyOccurrence.findMany({
      where: { workspaceId, competence, cancelledAt: null },
      include: { movements: true, fundingSource: { select: { name: true } } },
      orderBy: [{ expectedDate: "asc" }, { id: "asc" }],
    });

    type Bills = { count: number; incomplete: number; cents: bigint };
    const noBills = (): Bills => ({ count: 0, incomplete: 0, cents: 0n });
    const shared = noBills();
    const unspecified = noBills();
    const sources = new Map<
      string,
      { name: string; income: OccurrenceWithMovements | null; bills: Bills }
    >();
    // As receitas vêm primeiro para a fonte aparecer com o nome que tinha neste mês.
    for (const row of rows as OccurrenceWithMovements[]) {
      if (row.kind !== OccurrenceKind.INCOME || !row.incomeSourceId) continue;
      sources.set(row.incomeSourceId, { name: row.description, income: row, bills: noBills() });
    }
    for (const row of rows as OccurrenceWithMovements[]) {
      if (row.kind !== OccurrenceKind.EXPENSE) continue;
      let bills = row.fundingType === ExpenseFundingType.SHARED ? shared : unspecified;
      if (row.fundingType === ExpenseFundingType.INCOME_SOURCE && row.fundingSourceId) {
        const source = sources.get(row.fundingSourceId) ?? {
          name: row.fundingSource?.name ?? "Fonte de renda",
          income: null,
          bills: noBills(),
        };
        sources.set(row.fundingSourceId, source);
        bills = source.bills;
      }
      bills.count += 1;
      if (row.expectedCents === null) bills.incomplete += 1;
      else bills.cents += row.expectedCents;
    }

    const serializeBills = ({ count, incomplete, cents }: Bills) => ({
      count,
      incomplete,
      total: centsToMoney(cents),
    });
    return {
      workspaceId,
      competence,
      sources: [...sources].map(([id, { name, income, bills }]) => {
        const expected = income?.expectedCents ?? null;
        return {
          id,
          name,
          income:
            income && expected !== null
              ? {
                  expected: centsToMoney(expected),
                  received: centsToMoney(settledCentsFor(income)),
                  status: occurrenceStatus(income),
                }
              : null,
          bills: serializeBills(bills),
          remaining: expected === null ? null : centsToMoney(expected - bills.cents),
        };
      }),
      shared: serializeBills(shared),
      unspecified: serializeBills(unspecified),
    };
  }

  async getMonthLedger(
    workspaceId: string,
    competence: string,
    kind: "INCOME" | "EXPENSE",
  ): Promise<MonthLedger> {
    const workspace = await this.prisma.financialWorkspace.findUnique({
      where: { id: workspaceId },
      select: { timezone: true },
    });
    if (!workspace) throw new NotFoundException("Espaço financeiro não encontrado.");

    const today = dateInTimezone(new Date(), workspace.timezone);
    const [rows, close] = await Promise.all([
      this.prisma.monthlyOccurrence.findMany({
        where: {
          workspaceId,
          kind,
          OR: [
            { competence },
            {
              competence: { lt: competence },
              expectedDate: { lt: dateOnlyToUtc(today) },
              cancelledAt: null,
            },
          ],
        },
        include: { movements: true, fundingSource: { select: { name: true } } },
        orderBy: [{ expectedDate: "asc" }, { id: "asc" }],
      }),
      this.prisma.monthClose.findUnique({
        where: { workspaceId_competence: { workspaceId, competence } },
      }),
    ]);

    const items: MonthLedger["items"] = [];
    const groups = new Map<OccurrenceUrgency, { count: number; cents: bigint }>();
    let expectedCents = 0n;
    let settledCents = 0n;
    let openCents = 0n;
    let earlierCount = 0;
    let earlierCents = 0n;
    for (const row of rows as OccurrenceWithMovements[]) {
      const residual = residualCentsFor(row) ?? 0n;
      if (row.competence !== competence) {
        if (!isOverdue(row, today)) continue;
        earlierCount += 1;
        earlierCents += residual;
        continue;
      }
      const urgency = occurrenceUrgency(row, today);
      const settled = settledCentsFor(row);
      items.push({ ...serializeOccurrence(row), urgency });
      const group = groups.get(urgency) ?? { count: 0, cents: 0n };
      group.count += 1;
      group.cents += urgency === "SETTLED" ? settled : residual;
      groups.set(urgency, group);
      if (urgency === "CANCELLED") continue;
      expectedCents += row.expectedCents ?? 0n;
      settledCents += settled;
      openCents += residual;
    }

    const order: OccurrenceUrgency[] = [
      "OVERDUE",
      "INCOMPLETE",
      "NEXT_DAYS",
      "LATER",
      "SETTLED",
      "CANCELLED",
    ];
    return {
      workspaceId,
      competence,
      kind,
      today,
      monthStatus: close?.status === MonthCloseStatus.CLOSED ? "CLOSED" : "OPEN",
      items,
      groups: order.flatMap((urgency) => {
        const group = groups.get(urgency);
        if (!group) return [];
        const hasTotal = urgency !== "INCOMPLETE" && urgency !== "CANCELLED";
        return [
          { urgency, count: group.count, total: hasTotal ? centsToMoney(group.cents) : null },
        ];
      }),
      totals: {
        expected: centsToMoney(expectedCents),
        settled: centsToMoney(settledCents),
        open: centsToMoney(openCents),
      },
      earlierOverdue: { count: earlierCount, total: centsToMoney(earlierCents) },
    };
  }

  async getAnnualOverview(workspaceId: string, year: number): Promise<AnnualOverview> {
    const workspace = await this.prisma.financialWorkspace.findUnique({
      where: { id: workspaceId },
      include: { openingBalance: true },
    });
    if (!workspace?.openingBalance) {
      throw new NotFoundException("Espaço financeiro não encontrado.");
    }

    const startCompetence = workspace.openingBalance.startDate.toISOString().slice(0, 7);
    const firstCompetenceOfYear = `${year}-01`;
    const endCompetence = `${year + 1}-01`;
    const comparisonStart = `${year - 1}-12`;
    const competences = Array.from(
      { length: 12 },
      (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`,
    ).filter((competence) => competence >= startCompetence);

    const [occurrenceRows, movementRows, knownCompetences, summaries] = await Promise.all([
      this.prisma.monthlyOccurrence.findMany({
        where: {
          workspaceId,
          competence: { gte: comparisonStart, lt: endCompetence },
        },
        include: {
          movements: {
            include: { reversedBy: true },
            orderBy: [{ settledOn: "asc" }, { createdAt: "asc" }],
          },
          fundingSource: { select: { name: true } },
          expenseRule: { select: { id: true } },
        },
        orderBy: [{ competence: "asc" }, { expectedDate: "asc" }, { id: "asc" }],
      }),
      this.prisma.cashMovement.findMany({
        where: {
          workspaceId,
          settledOn: {
            gte: monthStart(firstCompetenceOfYear),
            lt: monthStart(endCompetence),
          },
        },
        include: {
          occurrence: {
            select: { description: true, competence: true, kind: true },
          },
          reversedBy: true,
        },
        orderBy: [{ settledOn: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      }),
      this.prisma.monthlyOccurrence.findMany({
        where: { workspaceId },
        select: { competence: true },
        distinct: ["competence"],
      }),
      Promise.all(
        competences.map((competence) =>
          this.calculateSummary(this.prisma, workspaceId, competence),
        ),
      ),
    ]);

    const occurrencesByCompetence = new Map<string, typeof occurrenceRows>();
    for (const occurrence of occurrenceRows) {
      if (occurrence.competence < firstCompetenceOfYear) continue;
      const existing = occurrencesByCompetence.get(occurrence.competence) ?? [];
      existing.push(occurrence);
      occurrencesByCompetence.set(occurrence.competence, existing);
    }

    const movementsByCompetence = new Map<string, typeof movementRows>();
    for (const movement of movementRows) {
      const competence = movement.settledOn.toISOString().slice(0, 7);
      const existing = movementsByCompetence.get(competence) ?? [];
      existing.push(movement);
      movementsByCompetence.set(competence, existing);
    }

    const expensesByRuleAndCompetence = new Map<string, (typeof occurrenceRows)[number]>();
    for (const occurrence of occurrenceRows) {
      if (
        !occurrence.expenseRuleId ||
        occurrence.expectedCents === null ||
        occurrence.cancelledAt
      ) {
        continue;
      }
      expensesByRuleAndCompetence.set(
        `${occurrence.expenseRuleId}:${occurrence.competence}`,
        occurrence,
      );
    }

    const expenseIncreases: AnnualOverview["expenseIncreases"] = [];
    for (const occurrence of occurrenceRows) {
      if (
        occurrence.competence < firstCompetenceOfYear ||
        occurrence.competence >= endCompetence ||
        !occurrence.expenseRuleId ||
        occurrence.expectedCents === null ||
        occurrence.cancelledAt
      ) {
        continue;
      }
      const previousCompetence = addMonths(occurrence.competence, -1);
      const previous = expensesByRuleAndCompetence.get(
        `${occurrence.expenseRuleId}:${previousCompetence}`,
      );
      if (
        !previous ||
        previous.expectedCents === null ||
        occurrence.expectedCents <= previous.expectedCents
      ) {
        continue;
      }
      const increaseCents = occurrence.expectedCents - previous.expectedCents;
      expenseIncreases.push({
        expenseRuleId: occurrence.expenseRuleId,
        previousCompetence,
        competence: occurrence.competence,
        description: occurrence.description,
        category: occurrence.category,
        previousAmount: centsToMoney(previous.expectedCents),
        currentAmount: centsToMoney(occurrence.expectedCents),
        increaseAmount: centsToMoney(increaseCents),
        increasePercent: Number((increaseCents * 10_000n) / previous.expectedCents) / 100,
      });
    }
    expenseIncreases.sort(
      (first, second) =>
        first.competence.localeCompare(second.competence) ||
        first.description.localeCompare(second.description, "pt-BR"),
    );

    const months: AnnualOverview["months"] = summaries.map((summary) => ({
      summary,
      netFlow: centsToMoney(
        parseMoneyToCents(summary.received, true) - parseMoneyToCents(summary.paid, true),
      ),
      occurrences: (occurrencesByCompetence.get(summary.competence) ?? []).map((occurrence) => ({
        ...serializeOccurrence(occurrence as OccurrenceWithMovements),
        expenseRuleId: occurrence.expenseRuleId,
      })),
      movements: (movementsByCompetence.get(summary.competence) ?? []).map((movement) => ({
        id: movement.id,
        occurrenceId: movement.occurrenceId,
        description: movement.occurrence.description,
        occurrenceCompetence: movement.occurrence.competence,
        occurrenceKind: movement.occurrence.kind,
        kind: movement.kind,
        amount: centsToMoney(
          movement.signedAmountCents < 0n
            ? -movement.signedAmountCents
            : movement.signedAmountCents,
        ),
        settledOn: movement.settledOn.toISOString().slice(0, 10),
        method: movement.method,
        note: movement.note,
        reason: movement.reason,
        reversed: Boolean(movement.reversedBy),
        createdAt: movement.createdAt.toISOString(),
      })),
    }));

    const availableYears = new Set<number>([
      Number(startCompetence.slice(0, 4)),
      Number(dateInTimezone(new Date(), workspace.timezone).slice(0, 4)),
      year,
      ...knownCompetences.map((entry) => Number(entry.competence.slice(0, 4))),
    ]);
    const receivedCents = summaries.reduce(
      (total, summary) => total + parseMoneyToCents(summary.received, true),
      0n,
    );
    const paidCents = summaries.reduce(
      (total, summary) => total + parseMoneyToCents(summary.paid, true),
      0n,
    );
    const latestSummary = summaries.at(-1);

    return {
      year,
      availableYears: [...availableYears].sort((first, second) => first - second),
      totals: {
        received: centsToMoney(receivedCents),
        paid: centsToMoney(paidCents),
        netFlow: centsToMoney(receivedCents - paidCents),
        availableBalance: latestSummary?.availableNow ?? null,
        projectedBalance: latestSummary?.projectedBalance ?? null,
        asOf: latestSummary?.asOf ?? null,
      },
      months,
      expenseIncreases,
    };
  }

  async getAnnualExpenseIncreases(
    workspaceId: string,
    fromCompetence: string,
    toCompetence: string,
  ): Promise<AnnualOverview["expenseIncreases"]> {
    const occurrences = await this.prisma.monthlyOccurrence.findMany({
      where: {
        workspaceId,
        competence: { in: [fromCompetence, toCompetence] },
        kind: OccurrenceKind.EXPENSE,
      },
      select: {
        competence: true,
        expenseRuleId: true,
        expectedCents: true,
        cancelledAt: true,
        description: true,
        category: true,
      },
    });

    return compareExpenseOccurrences(
      occurrences.filter((occurrence) => occurrence.competence === fromCompetence),
      occurrences.filter((occurrence) => occurrence.competence === toCompetence),
    );
  }

  async getConsolidatedSummary(
    actor: ActorIdentity,
    competence: string,
  ): Promise<ConsolidatedSummary> {
    const memberships = await this.prisma.membership.findMany({
      where: { accountId: actor.id },
      include: { workspace: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });
    const workspaces = await Promise.all(
      memberships.map(async ({ workspace }) => {
        const summary = await this.calculateSummary(this.prisma, workspace.id, competence);
        return {
          workspaceId: workspace.id,
          workspaceName: workspace.name,
          availableNow: summary.availableNow,
          asOf: summary.asOf,
        };
      }),
    );
    const totals = {
      availableNow: centsToMoney(
        workspaces.reduce(
          (sum, workspace) => sum + parseMoneyToCents(workspace.availableNow, true),
          0n,
        ),
      ),
    };
    return { competence, totals, workspaces };
  }

  async importHistorical(
    workspaceId: string,
    input: HistoricalImportRequest,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<HistoricalImportResult> {
    return this.withSerializationRetry(() =>
      this.prisma.$transaction(
        async (tx) => {
          await this.lockWorkspace(tx, workspaceId);
          const workspace = await tx.financialWorkspace.findUnique({
            where: { id: workspaceId },
            include: { openingBalance: true },
          });
          if (!workspace?.openingBalance) {
            throw new NotFoundException("Espaço financeiro não encontrado.");
          }
          const firstCompetence = input.rows.reduce(
            (first, row) => (row.competence < first ? row.competence : first),
            input.rows[0]!.competence,
          );
          if (workspace.openingBalance.startDate > monthStart(firstCompetence)) {
            throw new BadRequestException(
              `A data do saldo de abertura precisa ser igual ou anterior a ${firstCompetence}-01.`,
            );
          }

          let created = 0;
          let skipped = 0;
          const today = dateInTimezone(new Date(), workspace.timezone);
          const normalizedFileName = input.sourceFileName
            .trim()
            .normalize("NFC")
            .toLocaleLowerCase("pt-BR");
          for (const row of input.rows) {
            await this.assertMonthOpen(tx, workspaceId, row.competence);
            const sourceIdentity = [
              normalizedFileName,
              row.sourceSheet.trim().normalize("NFC").toLocaleLowerCase("pt-BR"),
              row.sourceCell.trim().toUpperCase(),
            ].join("|");
            const importSourceKey = this.hash(sourceIdentity);
            const rowHash = this.hash(
              JSON.stringify({
                kind: row.kind,
                competence: row.competence,
                description: row.description.trim(),
                category: row.category?.trim() || null,
                amount: centsToMoney(parseMoneyToCents(row.amount)),
                expectedDate: row.expectedDate,
                settledAmount: centsToMoney(parseMoneyToCents(row.settledAmount, true)),
                settledOn: row.settledOn,
                fundingType: row.fundingType ?? null,
                fundingSourceId: row.fundingSourceId ?? null,
              }),
            );
            const existingImport = await tx.monthlyOccurrence.findUnique({
              where: { workspaceId_importSourceKey: { workspaceId, importSourceKey } },
              select: { importHash: true },
            });
            if (existingImport) {
              if (existingImport.importHash !== rowHash) {
                throw new ConflictException(
                  `A linha ${row.sourceSheet}!${row.sourceCell} já foi importada com outros dados.`,
                );
              }
              skipped += 1;
              continue;
            }

            const expectedCents = parseMoneyToCents(row.amount);
            const settledCents = parseMoneyToCents(row.settledAmount, true);
            const expectedDate = dateOnlyToUtc(row.expectedDate);
            const settledDate = row.settledOn ? dateOnlyToUtc(row.settledOn) : null;
            const existingOccurrence = await tx.monthlyOccurrence.findFirst({
              where: {
                workspaceId,
                competence: row.competence,
                kind: row.kind,
                description: row.description.trim(),
                expectedCents,
                cancelledAt: null,
              },
              select: { id: true },
            });
            if (existingOccurrence) {
              throw new ConflictException(
                `A linha ${row.sourceSheet}!${row.sourceCell} parece já existir no espaço; nada foi importado.`,
              );
            }
            if (settledDate && row.settledOn! > today) {
              throw new BadRequestException(
                "Data de recebimento/pagamento futuro não é permitida.",
              );
            }
            const funding =
              row.kind === OccurrenceKind.EXPENSE
                ? await this.resolveExpenseFunding(
                    tx,
                    workspaceId,
                    row.fundingType,
                    row.fundingSourceId,
                    row.competence,
                  )
                : { fundingType: ExpenseFundingType.UNSPECIFIED, fundingSourceId: null };
            const occurrence = await tx.monthlyOccurrence.create({
              data: {
                workspaceId,
                kind: row.kind,
                competence: row.competence,
                description: row.description.trim(),
                category: row.category?.trim() || null,
                expectedCents,
                expectedDate,
                ...funding,
                recurring: false,
                importSourceKey,
                importHash: rowHash,
              },
              select: { id: true },
            });
            await this.audit(
              tx,
              workspaceId,
              actor.id,
              "occurrence.imported",
              occurrence.id,
              requestId,
              {
                sourceSheet: row.sourceSheet,
                sourceCell: row.sourceCell,
              },
            );

            if (settledCents > 0n && settledDate) {
              const movementKey = `import:${importSourceKey}:settlement`;
              const signedAmountCents =
                row.kind === OccurrenceKind.INCOME ? settledCents : -settledCents;
              const movement = await tx.cashMovement.create({
                data: {
                  workspaceId,
                  occurrenceId: occurrence.id,
                  signedAmountCents,
                  settledOn: settledDate,
                  method: null,
                  note: `Importado de ${row.sourceSheet}!${row.sourceCell}; data do mês usada como referência.`,
                  idempotencyKey: movementKey,
                  requestHash: rowHash,
                  actorId: actor.id,
                },
                select: { id: true },
              });
              await this.audit(
                tx,
                workspaceId,
                actor.id,
                "settlement.recorded",
                movement.id,
                requestId,
                {
                  kind: row.kind,
                  imported: true,
                },
              );
            }
            created += 1;
          }
          return { created, skipped };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  }

  async generateMonth(
    workspaceId: string,
    competence: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ created: number }> {
    const created = await this.withSerializationRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await this.lockWorkspace(tx, workspaceId);
        await this.assertMonthOpen(tx, workspaceId, competence);
        const [sourceRows, ruleRows] = await Promise.all([
          tx.incomeSource.findMany({
            where: { workspaceId },
            include: {
              revisions: {
                where: { effectiveFrom: { lte: competence } },
                orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
                take: 1,
              },
            },
          }),
          tx.expenseRule.findMany({
            where: { workspaceId },
            include: {
              revisions: {
                where: { effectiveFrom: { lte: competence } },
                orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
                take: 1,
              },
            },
          }),
        ]);
        const sources = sourceRows.flatMap((source) => {
          const revision = source.revisions[0];
          return revision?.active ? [{ source, revision }] : [];
        });
        const rules = ruleRows.flatMap((rule) => {
          const revision = rule.revisions[0];
          return revision?.active ? [{ rule, revision }] : [];
        });
        const [existingIncomeOccurrences, existingExpenseOccurrences] = await Promise.all([
          sources.length > 0
            ? tx.monthlyOccurrence.findMany({
                where: {
                  workspaceId,
                  competence,
                  incomeSourceId: { in: sources.map(({ source }) => source.id) },
                },
                select: { incomeSourceId: true },
              })
            : [],
          rules.length > 0
            ? tx.monthlyOccurrence.findMany({
                where: {
                  workspaceId,
                  competence,
                  expenseRuleId: { in: rules.map(({ rule }) => rule.id) },
                },
                select: { expenseRuleId: true },
              })
            : [],
        ]);
        const existingIncomeSourceIds = new Set(
          existingIncomeOccurrences.map((occurrence) => occurrence.incomeSourceId),
        );
        const existingExpenseRuleIds = new Set(
          existingExpenseOccurrences.map((occurrence) => occurrence.expenseRuleId),
        );
        const missingSources = sources.filter(
          ({ source }) => !existingIncomeSourceIds.has(source.id),
        );
        const missingRules = rules.filter(({ rule }) => !existingExpenseRuleIds.has(rule.id));

        let count = 0;
        if (missingSources.length > 0) {
          count += (
            await tx.monthlyOccurrence.createMany({
              data: missingSources.map(({ source, revision }) => ({
                workspaceId,
                kind: OccurrenceKind.INCOME,
                competence,
                description: revision.name,
                category: revision.category,
                expectedCents: revision.expectedCents,
                expectedDate: dateOnlyToUtc(dayForCompetence(competence, revision.expectedDay)),
                incomeSourceId: source.id,
                recurring: true,
              })),
            })
          ).count;
        }
        if (missingRules.length > 0) {
          count += (
            await tx.monthlyOccurrence.createMany({
              data: missingRules.map(({ rule, revision }) => ({
                workspaceId,
                kind: OccurrenceKind.EXPENSE,
                competence,
                description: revision.name,
                category: revision.category,
                expectedCents: revision.expectedCents,
                expectedDate: dateOnlyToUtc(dayForCompetence(competence, revision.dueDay)),
                expenseRuleId: rule.id,
                fundingType: revision.fundingType,
                fundingSourceId: revision.fundingSourceId,
                recurring: true,
              })),
            })
          ).count;
        }
        if (count > 0) {
          await this.audit(tx, workspaceId, actor.id, "month.generated", competence, requestId, {
            created: count,
          });
        }
        return count;
      }),
    );
    return { created };
  }

  async listOccurrences(workspaceId: string, query: OccurrenceQueryDto): Promise<OccurrenceList> {
    const limit = Math.min(query.limit ?? 50, 100);
    const cursorId = query.cursor ? this.decodeCursor(query.cursor) : undefined;
    const rows = await this.prisma.monthlyOccurrence.findMany({
      where: {
        workspaceId,
        competence: query.month,
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.search ? { description: { contains: query.search, mode: "insensitive" } } : {}),
      },
      include: {
        movements: { orderBy: [{ settledOn: "asc" }, { createdAt: "asc" }] },
        fundingSource: { select: { name: true } },
      },
      orderBy: [{ expectedDate: "asc" }, { id: "asc" }],
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      take: limit + 1,
    });
    const hasNextPage = rows.length > limit;
    const page = rows.slice(0, limit);
    const items = page
      .map((row) => serializeOccurrence(row as OccurrenceWithMovements))
      .filter((item) => {
        if (query.status === "all") return true;
        if (query.status === "open") return item.status === "PLANNED" || item.status === "PARTIAL";
        if (query.status === "done") return item.status === "SETTLED";
        return item.status !== "CANCELLED";
      });
    return {
      items,
      pageInfo: {
        nextCursor:
          hasNextPage && page.length > 0 ? this.encodeCursor(page[page.length - 1]!.id) : null,
        hasNextPage,
      },
    };
  }

  async createOccurrence(
    workspaceId: string,
    input: CreateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      await this.assertMonthOpen(tx, workspaceId, input.competence);
      if (input.kind === "INCOME" && (input.fundingType || input.fundingSourceId)) {
        throw new BadRequestException("Origem de pagamento só pode ser informada em uma despesa.");
      }
      const funding =
        input.kind === "EXPENSE"
          ? await this.resolveExpenseFunding(
              tx,
              workspaceId,
              input.fundingType,
              input.fundingSourceId,
              input.competence,
            )
          : { fundingType: ExpenseFundingType.UNSPECIFIED, fundingSourceId: null };
      const row = await tx.monthlyOccurrence.create({
        data: {
          workspaceId,
          kind: input.kind,
          competence: input.competence,
          description: input.description.trim(),
          category: input.category?.trim() || null,
          expectedCents: this.moneyCents(input.amount),
          expectedDate: dateOnlyToUtc(input.expectedDate),
          ...funding,
          recurring: false,
        },
        include: { movements: true, fundingSource: { select: { name: true } } },
      });
      await this.audit(tx, workspaceId, actor.id, "occurrence.created", row.id, requestId);
      return serializeOccurrence(row as OccurrenceWithMovements);
    });
  }

  async updateOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: UpdateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      const row = await tx.monthlyOccurrence.findFirst({
        where: { id: occurrenceId, workspaceId },
        include: {
          movements: { include: { reversedBy: true } },
          fundingSource: { select: { name: true } },
        },
      });
      if (!row) throw new NotFoundException("Lançamento não encontrado.");
      if (row.cancelledAt) throw new ConflictException("Este lançamento foi cancelado.");
      await this.assertMonthOpen(tx, workspaceId, row.competence);
      if (
        row.movements.some(
          (movement) => movement.kind === MovementKind.SETTLEMENT && !movement.reversedBy,
        )
      ) {
        throw new ConflictException(
          "Estorne as liquidações efetivas antes de ajustar o planejamento.",
        );
      }
      if (row.version !== input.version)
        throw new ConflictException("Este lançamento foi alterado. Atualize os dados.");
      if (input.expectedDate && input.expectedDate.slice(0, 7) !== row.competence) {
        throw new BadRequestException(
          "A data prevista deve permanecer na competência do lançamento.",
        );
      }
      if (row.kind === OccurrenceKind.INCOME && (input.fundingType || input.fundingSourceId)) {
        throw new BadRequestException("Origem de pagamento só pode ser alterada em uma despesa.");
      }
      const funding =
        row.kind === OccurrenceKind.EXPENSE &&
        (input.fundingType !== undefined || input.fundingSourceId !== undefined)
          ? await this.resolveExpenseFunding(
              tx,
              workspaceId,
              input.fundingType ?? (input.fundingSourceId ? "INCOME_SOURCE" : undefined),
              input.fundingSourceId ??
                (input.fundingType === "SHARED" || input.fundingType === "UNSPECIFIED"
                  ? undefined
                  : (row.fundingSourceId ?? undefined)),
              row.competence,
            )
          : undefined;

      const changed = await tx.monthlyOccurrence.updateMany({
        where: { id: occurrenceId, workspaceId, version: input.version },
        data: {
          ...(input.amount ? { expectedCents: this.moneyCents(input.amount) } : {}),
          ...(input.expectedDate ? { expectedDate: dateOnlyToUtc(input.expectedDate) } : {}),
          ...(input.description ? { description: input.description.trim() } : {}),
          ...(input.category !== undefined ? { category: input.category.trim() || null } : {}),
          ...(funding ? funding : {}),
          version: { increment: 1 },
        },
      });
      if (changed.count !== 1)
        throw new ConflictException("Este lançamento foi alterado. Atualize os dados.");
      const updated = await tx.monthlyOccurrence.findUniqueOrThrow({
        where: { id: occurrenceId },
        include: {
          movements: { include: { reversedBy: true } },
          fundingSource: { select: { name: true } },
        },
      });
      await this.audit(tx, workspaceId, actor.id, "occurrence.updated", occurrenceId, requestId);
      return serializeOccurrence(updated as OccurrenceWithMovements);
    });
  }

  async cancelOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: CancelOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      const row = await tx.monthlyOccurrence.findFirst({
        where: { id: occurrenceId, workspaceId },
        include: {
          movements: { include: { reversedBy: true } },
          fundingSource: { select: { name: true } },
        },
      });
      if (!row) throw new NotFoundException("Lançamento não encontrado.");
      if (row.cancelledAt) throw new ConflictException("Este lançamento já foi cancelado.");
      await this.assertMonthOpen(tx, workspaceId, row.competence);
      if (row.version !== input.version) {
        throw new ConflictException("Este lançamento foi alterado. Atualize os dados.");
      }
      if (
        row.movements.some(
          (movement) => movement.kind === MovementKind.SETTLEMENT && !movement.reversedBy,
        )
      ) {
        throw new ConflictException(
          "Estorne as liquidações efetivas antes de cancelar este lançamento.",
        );
      }
      const changed = await tx.monthlyOccurrence.updateMany({
        where: { id: occurrenceId, workspaceId, version: input.version, cancelledAt: null },
        data: { cancelledAt: new Date(), version: { increment: 1 } },
      });
      if (changed.count !== 1) {
        throw new ConflictException("Este lançamento foi alterado. Atualize os dados.");
      }
      const cancelled = await tx.monthlyOccurrence.findUniqueOrThrow({
        where: { id: occurrenceId },
        include: {
          movements: { include: { reversedBy: true } },
          fundingSource: { select: { name: true } },
        },
      });
      await this.audit(tx, workspaceId, actor.id, "occurrence.cancelled", occurrenceId, requestId);
      return serializeOccurrence(cancelled as OccurrenceWithMovements);
    });
  }

  async listRules(workspaceId: string) {
    const [incomes, expenses] = await Promise.all([
      this.prisma.incomeSource.findMany({
        where: { workspaceId },
        include: {
          revisions: {
            orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
            take: 1,
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.expenseRule.findMany({
        where: { workspaceId },
        include: {
          fundingSource: { select: { name: true } },
          revisions: {
            orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
            take: 1,
          },
        },
        orderBy: { dueDay: "asc" },
      }),
    ]);
    return {
      incomes: incomes.map((item) => ({
        id: item.id,
        name: item.name,
        amount: centsToMoney(item.expectedCents),
        expectedDay: item.expectedDay,
        category: item.category,
        active: item.active,
        version: item.version,
        effectiveFrom: item.revisions[0]?.effectiveFrom ?? "0001-01",
      })),
      expenses: expenses.map((item) => ({
        id: item.id,
        name: item.name,
        amount: centsToMoney(item.expectedCents),
        dueDay: item.dueDay,
        category: item.category,
        active: item.active,
        version: item.version,
        effectiveFrom: item.revisions[0]?.effectiveFrom ?? "0001-01",
        fundingType: item.fundingType,
        fundingSourceId: item.fundingSourceId,
        fundingSourceName: item.fundingSource?.name ?? null,
      })),
    };
  }

  async updateIncomeSource(
    workspaceId: string,
    sourceId: string,
    input: UpdateIncomeSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<IncomeSourceContract> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      await this.assertRecurringEffectiveFrom(tx, workspaceId, input.effectiveFrom);
      await this.assertMonthOpen(tx, workspaceId, input.effectiveFrom);
      const source = await tx.incomeSource.findFirst({ where: { id: sourceId, workspaceId } });
      if (!source) throw new NotFoundException("Fonte de renda não encontrada.");
      if (source.version !== input.version) {
        throw new ConflictException("Esta fonte foi alterada. Atualize os dados.");
      }
      const previous = await tx.incomeSourceRevision.findFirst({
        where: {
          workspaceId,
          incomeSourceId: sourceId,
          effectiveFrom: { lte: input.effectiveFrom },
        },
        orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
      });
      if (!previous) {
        throw new ConflictException("A competência informada é anterior à criação desta fonte.");
      }
      const version = source.version + 1;
      const revision = await tx.incomeSourceRevision.create({
        data: {
          workspaceId,
          incomeSourceId: sourceId,
          version,
          effectiveFrom: input.effectiveFrom,
          name: input.name?.trim() ?? previous.name,
          expectedCents: input.amount ? this.moneyCents(input.amount) : previous.expectedCents,
          expectedDay: input.expectedDay ?? previous.expectedDay,
          category: input.category?.trim() ?? previous.category,
          active: input.active ?? previous.active,
          createdBy: actor.id,
        },
      });
      if (input.active !== undefined) {
        // Remover ou reativar vale dali em diante, inclusive para alterações já agendadas.
        await tx.incomeSourceRevision.updateMany({
          where: {
            workspaceId,
            incomeSourceId: sourceId,
            effectiveFrom: { gt: input.effectiveFrom },
          },
          data: { active: input.active },
        });
      }
      const nextRevision = await tx.incomeSourceRevision.findFirst({
        where: {
          workspaceId,
          incomeSourceId: sourceId,
          effectiveFrom: { gt: input.effectiveFrom },
        },
        orderBy: [{ effectiveFrom: "asc" }, { version: "asc" }],
        select: { effectiveFrom: true },
      });
      const latest = await tx.incomeSourceRevision.findFirstOrThrow({
        where: { workspaceId, incomeSourceId: sourceId },
        orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
      });
      const parentUpdate = await tx.incomeSource.updateMany({
        where: { id: sourceId, workspaceId, version: input.version },
        data: {
          name: latest.name,
          expectedCents: latest.expectedCents,
          expectedDay: latest.expectedDay,
          category: latest.category,
          active: latest.active,
          version: { increment: 1 },
        },
      });
      if (parentUpdate.count !== 1) {
        throw new ConflictException("Esta fonte foi alterada. Atualize os dados.");
      }

      const range = {
        gte: input.effectiveFrom,
        ...(nextRevision ? { lt: nextRevision.effectiveFrom } : {}),
      };
      const closedMonths = await tx.monthClose.findMany({
        where: { workspaceId, status: MonthCloseStatus.CLOSED, competence: range },
        select: { competence: true },
      });
      const closedCompetences = new Set(closedMonths.map((month) => month.competence));
      const occurrences = await tx.monthlyOccurrence.findMany({
        where: { workspaceId, incomeSourceId: sourceId, competence: range, cancelledAt: null },
        include: { movements: { include: { reversedBy: true } } },
      });
      let updatedOccurrences = 0;
      for (const occurrence of occurrences) {
        if (closedCompetences.has(occurrence.competence)) continue;
        if (
          occurrence.movements.some(
            (movement) => movement.kind === MovementKind.SETTLEMENT && !movement.reversedBy,
          )
        ) {
          continue;
        }
        const changed = await tx.monthlyOccurrence.updateMany({
          where: { id: occurrence.id, workspaceId, version: occurrence.version, cancelledAt: null },
          data: {
            description: revision.name,
            category: revision.category,
            expectedCents: revision.expectedCents,
            expectedDate: dateOnlyToUtc(
              dayForCompetence(occurrence.competence, revision.expectedDay),
            ),
            version: { increment: 1 },
          },
        });
        if (changed.count !== 1) {
          throw new ConflictException(
            "Uma ocorrência foi alterada durante a revisão. Atualize os dados.",
          );
        }
        updatedOccurrences += 1;
      }
      await this.audit(tx, workspaceId, actor.id, "income-source.revised", sourceId, requestId, {
        version,
        effectiveFrom: input.effectiveFrom,
        updatedOccurrences,
      });
      return {
        id: sourceId,
        name: latest.name,
        amount: centsToMoney(latest.expectedCents),
        expectedDay: latest.expectedDay,
        category: latest.category,
        active: latest.active,
        version,
        effectiveFrom: latest.effectiveFrom,
      };
    });
  }

  async updateExpenseRule(
    workspaceId: string,
    ruleId: string,
    input: UpdateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<ExpenseRuleContract> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      await this.assertRecurringEffectiveFrom(tx, workspaceId, input.effectiveFrom);
      await this.assertMonthOpen(tx, workspaceId, input.effectiveFrom);
      const rule = await tx.expenseRule.findFirst({ where: { id: ruleId, workspaceId } });
      if (!rule) throw new NotFoundException("Regra recorrente não encontrada.");
      if (rule.version !== input.version) {
        throw new ConflictException("Esta regra foi alterada. Atualize os dados.");
      }
      const previous = await tx.expenseRuleRevision.findFirst({
        where: { workspaceId, expenseRuleId: ruleId, effectiveFrom: { lte: input.effectiveFrom } },
        orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
      });
      if (!previous) {
        throw new ConflictException("A competência informada é anterior à criação desta regra.");
      }
      const funding =
        input.fundingType !== undefined || input.fundingSourceId !== undefined
          ? await this.resolveExpenseFunding(
              tx,
              workspaceId,
              input.fundingType ?? (input.fundingSourceId ? "INCOME_SOURCE" : undefined),
              input.fundingSourceId ??
                (input.fundingType === "SHARED" || input.fundingType === "UNSPECIFIED"
                  ? undefined
                  : (previous.fundingSourceId ?? undefined)),
              input.effectiveFrom,
            )
          : { fundingType: previous.fundingType, fundingSourceId: previous.fundingSourceId };
      const version = rule.version + 1;
      const revision = await tx.expenseRuleRevision.create({
        data: {
          workspaceId,
          expenseRuleId: ruleId,
          version,
          effectiveFrom: input.effectiveFrom,
          name: input.name?.trim() ?? previous.name,
          category: input.category?.trim() ?? previous.category,
          expectedCents: input.amount ? this.moneyCents(input.amount) : previous.expectedCents,
          dueDay: input.dueDay ?? previous.dueDay,
          ...funding,
          active: input.active ?? previous.active,
          createdBy: actor.id,
        },
      });
      if (input.active !== undefined) {
        // Remover ou reativar vale dali em diante, inclusive para alterações já agendadas.
        await tx.expenseRuleRevision.updateMany({
          where: {
            workspaceId,
            expenseRuleId: ruleId,
            effectiveFrom: { gt: input.effectiveFrom },
          },
          data: { active: input.active },
        });
      }
      const nextRevision = await tx.expenseRuleRevision.findFirst({
        where: { workspaceId, expenseRuleId: ruleId, effectiveFrom: { gt: input.effectiveFrom } },
        orderBy: [{ effectiveFrom: "asc" }, { version: "asc" }],
        select: { effectiveFrom: true },
      });
      const latest = await tx.expenseRuleRevision.findFirstOrThrow({
        where: { workspaceId, expenseRuleId: ruleId },
        orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
      });
      const parentUpdate = await tx.expenseRule.updateMany({
        where: { id: ruleId, workspaceId, version: input.version },
        data: {
          name: latest.name,
          category: latest.category,
          expectedCents: latest.expectedCents,
          dueDay: latest.dueDay,
          fundingType: latest.fundingType,
          fundingSourceId: latest.fundingSourceId,
          active: latest.active,
          version: { increment: 1 },
        },
      });
      if (parentUpdate.count !== 1) {
        throw new ConflictException("Esta regra foi alterada. Atualize os dados.");
      }

      const range = {
        gte: input.effectiveFrom,
        ...(nextRevision ? { lt: nextRevision.effectiveFrom } : {}),
      };
      const closedMonths = await tx.monthClose.findMany({
        where: { workspaceId, status: MonthCloseStatus.CLOSED, competence: range },
        select: { competence: true },
      });
      const closedCompetences = new Set(closedMonths.map((month) => month.competence));
      const occurrences = await tx.monthlyOccurrence.findMany({
        where: { workspaceId, expenseRuleId: ruleId, competence: range, cancelledAt: null },
        include: { movements: { include: { reversedBy: true } } },
      });
      let updatedOccurrences = 0;
      for (const occurrence of occurrences) {
        if (closedCompetences.has(occurrence.competence)) continue;
        if (
          occurrence.movements.some(
            (movement) => movement.kind === MovementKind.SETTLEMENT && !movement.reversedBy,
          )
        ) {
          continue;
        }
        const changed = await tx.monthlyOccurrence.updateMany({
          where: { id: occurrence.id, workspaceId, version: occurrence.version, cancelledAt: null },
          data: {
            description: revision.name,
            category: revision.category,
            expectedCents: revision.expectedCents,
            expectedDate: dateOnlyToUtc(dayForCompetence(occurrence.competence, revision.dueDay)),
            fundingType: revision.fundingType,
            fundingSourceId: revision.fundingSourceId,
            version: { increment: 1 },
          },
        });
        if (changed.count !== 1) {
          throw new ConflictException(
            "Uma ocorrência foi alterada durante a revisão. Atualize os dados.",
          );
        }
        updatedOccurrences += 1;
      }
      await this.audit(tx, workspaceId, actor.id, "expense-rule.revised", ruleId, requestId, {
        version,
        effectiveFrom: input.effectiveFrom,
        updatedOccurrences,
      });
      const updatedRule = await tx.expenseRule.findFirstOrThrow({
        where: { id: ruleId, workspaceId },
        include: { fundingSource: { select: { name: true } } },
      });
      return {
        id: ruleId,
        name: updatedRule.name,
        amount: centsToMoney(updatedRule.expectedCents),
        dueDay: updatedRule.dueDay,
        category: updatedRule.category,
        active: updatedRule.active,
        version: updatedRule.version,
        effectiveFrom: latest.effectiveFrom,
        fundingType: updatedRule.fundingType,
        fundingSourceId: updatedRule.fundingSourceId,
        fundingSourceName: updatedRule.fundingSource?.name ?? null,
      };
    });
  }

  async createSource(
    workspaceId: string,
    input: CreateSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      await this.assertMonthOpen(tx, workspaceId, input.competence);
      const source = await tx.incomeSource.create({
        data: {
          workspaceId,
          name: input.name.trim(),
          expectedCents: this.moneyCents(input.amount),
          expectedDay: input.expectedDay,
          category: input.category?.trim() || "Salário",
        },
      });
      await tx.incomeSourceRevision.create({
        data: {
          workspaceId,
          incomeSourceId: source.id,
          version: source.version,
          effectiveFrom: input.competence,
          name: source.name,
          expectedCents: source.expectedCents,
          expectedDay: source.expectedDay,
          category: source.category,
          active: source.active,
          createdBy: actor.id,
        },
      });
      const occurrence = await tx.monthlyOccurrence.create({
        data: {
          workspaceId,
          kind: OccurrenceKind.INCOME,
          competence: input.competence,
          description: source.name,
          category: source.category,
          expectedCents: source.expectedCents,
          expectedDate: dateOnlyToUtc(dayForCompetence(input.competence, source.expectedDay)),
          incomeSourceId: source.id,
          recurring: true,
        },
        include: { movements: true },
      });
      await this.audit(tx, workspaceId, actor.id, "income-source.created", source.id, requestId);
      return serializeOccurrence(occurrence as OccurrenceWithMovements);
    });
  }

  async createExpenseRule(
    workspaceId: string,
    input: CreateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<Occurrence> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockWorkspace(tx, workspaceId);
      await this.assertMonthOpen(tx, workspaceId, input.competence);
      const funding = await this.resolveExpenseFunding(
        tx,
        workspaceId,
        input.fundingType,
        input.fundingSourceId,
        input.competence,
      );
      const rule = await tx.expenseRule.create({
        data: {
          workspaceId,
          name: input.name.trim(),
          category: input.category.trim(),
          expectedCents: this.moneyCents(input.amount),
          dueDay: input.dueDay,
          ...funding,
        },
      });
      await tx.expenseRuleRevision.create({
        data: {
          workspaceId,
          expenseRuleId: rule.id,
          version: rule.version,
          effectiveFrom: input.competence,
          name: rule.name,
          category: rule.category,
          expectedCents: rule.expectedCents,
          dueDay: rule.dueDay,
          fundingType: rule.fundingType,
          fundingSourceId: rule.fundingSourceId,
          active: rule.active,
          createdBy: actor.id,
        },
      });
      const occurrence = await tx.monthlyOccurrence.create({
        data: {
          workspaceId,
          kind: OccurrenceKind.EXPENSE,
          competence: input.competence,
          description: rule.name,
          category: rule.category,
          expectedCents: rule.expectedCents,
          expectedDate: dateOnlyToUtc(dayForCompetence(input.competence, rule.dueDay)),
          expenseRuleId: rule.id,
          fundingType: rule.fundingType,
          fundingSourceId: rule.fundingSourceId,
          recurring: true,
        },
        include: { movements: true, fundingSource: { select: { name: true } } },
      });
      await this.audit(tx, workspaceId, actor.id, "expense-rule.created", rule.id, requestId);
      return serializeOccurrence(occurrence as OccurrenceWithMovements);
    });
  }

  async settle(
    workspaceId: string,
    occurrenceId: string,
    input: SettleOccurrenceDto,
    idempotencyKey: string,
    actor: ActorIdentity,
    requestId: string,
  ) {
    const amountCents = this.moneyCents(input.amount);
    const settledOn = dateOnlyToUtc(input.settledOn);
    const requestHash = this.hash(
      JSON.stringify({
        operation: "settlement",
        occurrenceId,
        amount: input.amount,
        settledOn: input.settledOn,
        method: input.method ?? null,
        note: input.note ?? null,
      }),
    );

    return this.withSerializationRetry(() =>
      this.prisma.$transaction(
        async (tx) => {
          await this.lockWorkspace(tx, workspaceId);
          const existing = await tx.cashMovement.findUnique({
            where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
            include: { occurrence: true, reversedBy: true },
          });
          if (existing) {
            if (existing.requestHash !== requestHash) {
              throw new ConflictException(
                "Esta chave Idempotency-Key já foi usada com outro conteúdo.",
              );
            }
            return this.serializeMovement(existing);
          }

          const occurrence = await tx.monthlyOccurrence.findFirst({
            where: { id: occurrenceId, workspaceId },
            include: { movements: true, workspace: true },
          });
          if (!occurrence) throw new NotFoundException("Lançamento não encontrado.");
          if (occurrence.cancelledAt) throw new ConflictException("Este lançamento foi cancelado.");
          await this.assertMonthOpen(tx, workspaceId, occurrence.competence);
          if (occurrence.expectedCents === null) {
            throw new ConflictException(
              "Defina um valor esperado antes de registrar a liquidação.",
            );
          }
          if (input.settledOn > dateInTimezone(new Date(), occurrence.workspace.timezone)) {
            throw new BadRequestException("Movimentações com data futura não são permitidas.");
          }
          const residual = residualCentsFor(occurrence as OccurrenceWithMovements);
          if (residual === null || amountCents > residual) {
            throw new ConflictException(
              "O valor excede o residual. Atualize o lançamento e tente novamente.",
            );
          }

          const signedAmountCents =
            occurrence.kind === OccurrenceKind.INCOME ? amountCents : -amountCents;
          const movement = await tx.cashMovement.create({
            data: {
              workspaceId,
              occurrenceId,
              signedAmountCents,
              settledOn,
              method: input.method?.trim() || null,
              note: input.note?.trim() || null,
              idempotencyKey,
              requestHash,
              actorId: actor.id,
            },
            include: { occurrence: true, reversedBy: true },
          });
          await this.audit(
            tx,
            workspaceId,
            actor.id,
            "settlement.recorded",
            movement.id,
            requestId,
            {
              kind: occurrence.kind,
            },
          );
          return this.serializeMovement(movement);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  }

  async listMovements(
    workspaceId: string,
    query: { month?: string; occurrenceId?: string; limit: number; cursor?: string },
  ): Promise<MovementList> {
    const limit = Math.min(query.limit ?? 50, 100);
    const cursorId = query.cursor ? this.decodeCursor(query.cursor) : undefined;
    const [start, end] = query.month
      ? [monthStart(query.month), monthEnd(query.month)]
      : [undefined, undefined];
    const rows = await this.prisma.cashMovement.findMany({
      where: {
        workspaceId,
        ...(query.occurrenceId ? { occurrenceId: query.occurrenceId } : {}),
        ...(start && end ? { settledOn: { gte: start, lte: end } } : {}),
      },
      include: { occurrence: true, reversedBy: true },
      orderBy: [{ settledOn: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      take: limit + 1,
    });
    const hasNextPage = rows.length > limit;
    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => this.serializeMovement(row)),
      pageInfo: {
        nextCursor:
          hasNextPage && page.length > 0 ? this.encodeCursor(page[page.length - 1]!.id) : null,
        hasNextPage,
      },
    };
  }

  async reverse(
    workspaceId: string,
    movementId: string,
    reason: string,
    idempotencyKey: string,
    actor: ActorIdentity,
    requestId: string,
  ) {
    const requestHash = this.hash(JSON.stringify({ operation: "reversal", movementId, reason }));
    return this.prisma.$transaction(
      async (tx) => {
        await this.lockWorkspace(tx, workspaceId);
        const existing = await tx.cashMovement.findUnique({
          where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
          include: { occurrence: true, reversedBy: true },
        });
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new ConflictException(
              "Esta chave Idempotency-Key já foi usada com outro conteúdo.",
            );
          }
          return this.serializeMovement(existing);
        }

        const original = await tx.cashMovement.findFirst({
          where: { id: movementId, workspaceId },
          include: { occurrence: { include: { workspace: true } }, reversedBy: true },
        });
        if (!original) throw new NotFoundException("Movimentação não encontrada.");
        if (original.kind !== MovementKind.SETTLEMENT) {
          throw new ConflictException("Somente uma liquidação original pode ser estornada.");
        }
        if (original.reversedBy) throw new ConflictException("Esta movimentação já foi estornada.");
        await this.assertMonthOpen(tx, workspaceId, original.occurrence.competence);

        const reversal = await tx.cashMovement.create({
          data: {
            workspaceId,
            occurrenceId: original.occurrenceId,
            signedAmountCents: -original.signedAmountCents,
            settledOn: dateOnlyToUtc(
              dateInTimezone(new Date(), original.occurrence.workspace.timezone),
            ),
            kind: MovementKind.REVERSAL,
            reason,
            idempotencyKey,
            requestHash,
            reversalOfId: original.id,
            actorId: actor.id,
          },
          include: { occurrence: true, reversedBy: true },
        });
        await this.audit(tx, workspaceId, actor.id, "settlement.reversed", original.id, requestId, {
          reversalId: reversal.id,
          reason,
        });
        return this.serializeMovement(reversal);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async closeMonth(
    workspaceId: string,
    competence: string,
    confirmPending: boolean,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ competence: string; status: "CLOSED"; realizedClosingBalance: string }> {
    const now = new Date();
    const currentMonth = dateInTimezone(now, "America/Sao_Paulo").slice(0, 7);
    if (competence > currentMonth)
      throw new BadRequestException("Não é possível fechar uma competência futura.");

    return this.prisma.$transaction(
      async (tx) => {
        await this.lockWorkspace(tx, workspaceId);
        const currentClose = await tx.monthClose.findUnique({
          where: { workspaceId_competence: { workspaceId, competence } },
        });
        if (currentClose?.status === MonthCloseStatus.CLOSED) {
          throw new ConflictException("Esta competência já está fechada.");
        }
        const summary = await this.calculateSummary(tx, workspaceId, competence);
        if (summary.openOccurrences > 0 && !confirmPending) {
          throw new ConflictException(
            "Confirme o fechamento sabendo que ainda há lançamentos pendentes.",
          );
        }
        const realizedCents = this.moneyCents(summary.availableNow);
        await tx.monthClose.upsert({
          where: { workspaceId_competence: { workspaceId, competence } },
          create: {
            workspaceId,
            competence,
            status: MonthCloseStatus.CLOSED,
            realizedClosingCents: realizedCents,
            revision: 1,
            closedAt: now,
            closedBy: actor.id,
          },
          update: {
            status: MonthCloseStatus.CLOSED,
            realizedClosingCents: realizedCents,
            revision: { increment: 1 },
            closedAt: now,
            closedBy: actor.id,
            reopenedAt: null,
            reopenedBy: null,
            reopenReason: null,
          },
        });
        await this.audit(tx, workspaceId, actor.id, "month.closed", competence, requestId, {
          pendingConfirmed: confirmPending,
        });
        return {
          competence,
          status: "CLOSED",
          realizedClosingBalance: summary.availableNow,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async reopenMonth(
    workspaceId: string,
    competence: string,
    reason: string,
    actor: ActorIdentity,
    requestId: string,
  ): Promise<{ competence: string; status: "OPEN"; affectedMonths: string[] }> {
    const now = new Date();
    return this.prisma.$transaction(
      async (tx) => {
        await this.lockWorkspace(tx, workspaceId);
        const current = await tx.monthClose.findUnique({
          where: { workspaceId_competence: { workspaceId, competence } },
        });
        if (current?.status !== MonthCloseStatus.CLOSED) {
          throw new ConflictException("Esta competência não está fechada.");
        }
        const affected = await tx.monthClose.findMany({
          where: {
            workspaceId,
            competence: { gte: competence },
            status: MonthCloseStatus.CLOSED,
          },
          orderBy: { competence: "asc" },
          select: { competence: true },
        });
        await tx.monthClose.updateMany({
          where: {
            workspaceId,
            competence: { gte: competence },
            status: MonthCloseStatus.CLOSED,
          },
          data: {
            status: MonthCloseStatus.OPEN,
            revision: { increment: 1 },
            reopenedAt: now,
            reopenedBy: actor.id,
            reopenReason: reason,
          },
        });
        await this.audit(tx, workspaceId, actor.id, "month.reopened", competence, requestId, {
          reason,
          affectedMonths: affected.map((entry) => entry.competence),
        });
        return {
          competence,
          status: "OPEN",
          affectedMonths: affected.map((entry) => entry.competence),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async calculateSummary(
    client: FinanceClient,
    workspaceId: string,
    competence: string,
  ): Promise<MonthSummary> {
    const workspace = await client.financialWorkspace.findUnique({
      where: { id: workspaceId },
      include: { openingBalance: true },
    });
    if (!workspace || !workspace.openingBalance)
      throw new NotFoundException("Espaço financeiro não encontrado.");

    const start = monthStart(competence);
    const end = monthEnd(competence);
    const today = dateInTimezone(new Date(), workspace.timezone);
    const currentCompetence = today.slice(0, 7);
    const asOf =
      competence < currentCompetence
        ? end
        : competence === currentCompetence
          ? dateOnlyToUtc(today)
          : new Date(start.getTime() - 86_400_000);
    const asOfDate = asOf.toISOString().slice(0, 10);

    const previousClose = await client.monthClose.findFirst({
      where: {
        workspaceId,
        competence: { lt: competence },
        status: MonthCloseStatus.CLOSED,
      },
      orderBy: { competence: "desc" },
    });
    const baseAmount = previousClose?.realizedClosingCents ?? workspace.openingBalance.amountCents;
    const carryStart = previousClose?.competence
      ? monthStart(addMonths(previousClose.competence, 1))
      : workspace.openingBalance.startDate;
    const carryMovements = await client.cashMovement.findMany({
      where: { workspaceId, settledOn: { gte: carryStart, lt: start } },
      select: { signedAmountCents: true },
    });
    const openingBalanceCents = carryMovements.reduce(
      (sum, movement) => sum + movement.signedAmountCents,
      baseAmount,
    );

    const periodMovements = await client.cashMovement.findMany({
      where: { workspaceId, settledOn: { gte: start, lte: asOf } },
      include: { occurrence: { select: { kind: true } } },
    });
    const movementNet = periodMovements.reduce(
      (sum, movement) => sum + movement.signedAmountCents,
      0n,
    );
    const receivedCents = periodMovements.reduce(
      (sum, movement) =>
        movement.occurrence.kind === OccurrenceKind.INCOME ? sum + movement.signedAmountCents : sum,
      0n,
    );
    const paidCents = periodMovements.reduce(
      (sum, movement) =>
        movement.occurrence.kind === OccurrenceKind.EXPENSE
          ? sum - movement.signedAmountCents
          : sum,
      0n,
    );
    const availableNowCents = openingBalanceCents + movementNet;

    const forecastOccurrences = await client.monthlyOccurrence.findMany({
      where: {
        workspaceId,
        competence: { lte: competence },
        expectedDate: { lte: end },
        cancelledAt: null,
      },
      include: {
        movements: { where: { settledOn: { lte: asOf } } },
      },
      orderBy: [{ expectedDate: "asc" }, { id: "asc" }],
    });
    let toReceiveCents = 0n;
    let toPayCents = 0n;
    let incompleteOccurrences = 0;
    let openOccurrences = 0;
    let budgetIncomeCents = 0n;
    let budgetExpensesCents = 0n;
    for (const occurrence of forecastOccurrences as OccurrenceWithMovements[]) {
      if (occurrence.competence === competence && occurrence.expectedCents !== null) {
        if (occurrence.kind === OccurrenceKind.INCOME)
          budgetIncomeCents += occurrence.expectedCents;
        else budgetExpensesCents += occurrence.expectedCents;
      }
      const residual = residualCentsFor(occurrence, asOf);
      if (residual === null) {
        incompleteOccurrences += 1;
        openOccurrences += 1;
      } else if (residual > 0n) {
        openOccurrences += 1;
        if (occurrence.kind === OccurrenceKind.INCOME) toReceiveCents += residual;
        else toPayCents += residual;
      }
    }
    const close = await client.monthClose.findUnique({
      where: { workspaceId_competence: { workspaceId, competence } },
      select: { status: true },
    });

    return {
      workspaceId,
      competence,
      openingBalance: centsToMoney(openingBalanceCents),
      received: centsToMoney(receivedCents),
      paid: centsToMoney(paidCents),
      availableNow: centsToMoney(availableNowCents),
      toReceive: centsToMoney(toReceiveCents),
      toPay: centsToMoney(toPayCents),
      projectedBalance: centsToMoney(availableNowCents + toReceiveCents - toPayCents),
      budgetIncome: centsToMoney(budgetIncomeCents),
      budgetExpenses: centsToMoney(budgetExpensesCents),
      budgetBalance: centsToMoney(budgetIncomeCents - budgetExpensesCents),
      openOccurrences,
      incompleteOccurrences,
      asOf: asOfDate,
      monthStatus: close?.status ?? "OPEN",
    };
  }

  private async assertMonthOpen(
    client: FinanceClient,
    workspaceId: string,
    competence: string,
  ): Promise<void> {
    const close = await client.monthClose.findUnique({
      where: { workspaceId_competence: { workspaceId, competence } },
      select: { status: true },
    });
    if (close?.status === MonthCloseStatus.CLOSED) {
      throw new ConflictException(
        "A competência está fechada. Reabra o mês antes de alterar os dados.",
      );
    }
  }

  private async assertRecurringEffectiveFrom(
    client: FinanceClient,
    workspaceId: string,
    competence: string,
  ): Promise<void> {
    const workspace = await client.financialWorkspace.findUnique({
      where: { id: workspaceId },
      select: { timezone: true },
    });
    if (!workspace) throw new NotFoundException("Espaço financeiro não encontrado.");
    const currentCompetence = dateInTimezone(new Date(), workspace.timezone).slice(0, 7);
    if (competence < currentCompetence) {
      throw new BadRequestException(
        "A competência efetiva precisa ser a atual ou uma competência futura.",
      );
    }
  }

  private async withSerializationRetry<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        const isSerializationFailure =
          typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
        if (!isSerializationFailure || attempt >= 2) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, 10 * (attempt + 1)));
      }
    }
  }

  private async lockWorkspace(tx: Prisma.TransactionClient, workspaceId: string): Promise<void> {
    if (this.prisma.databaseProvider === "sqlite") {
      const workspace = await tx.financialWorkspace.findUnique({
        where: { id: workspaceId },
        select: { id: true },
      });
      if (!workspace) throw new NotFoundException("Espaço financeiro não encontrado.");
      return;
    }

    const result = await tx.$queryRawUnsafe<Array<{ id: string }>>(
      'SELECT "id" FROM "financial_workspaces" WHERE "id" = $1 FOR UPDATE',
      workspaceId,
    );
    if (result.length === 0) throw new NotFoundException("Espaço financeiro não encontrado.");
  }

  private async audit(
    tx: Prisma.TransactionClient,
    workspaceId: string,
    actorId: string,
    action: string,
    resourceId: string,
    requestId: string,
    details?: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.auditEvent.create({
      data: {
        workspaceId,
        actorId,
        action,
        resourceId,
        requestId,
        ...(details ? { details } : {}),
      },
    });
  }

  private serializeMovement(
    movement: CashMovement & {
      occurrence: { description: string };
      reversedBy?: CashMovement | null;
    },
  ) {
    return {
      id: movement.id,
      occurrenceId: movement.occurrenceId,
      description: movement.occurrence.description,
      kind: movement.kind,
      signedAmount: centsToMoney(movement.signedAmountCents),
      settledOn: movement.settledOn.toISOString().slice(0, 10),
      method: movement.method,
      note: movement.note,
      reason: movement.reason,
      reversed: Boolean(movement.reversedBy),
      createdAt: movement.createdAt.toISOString(),
    };
  }

  private async resolveExpenseFunding(
    tx: FinanceClient,
    workspaceId: string,
    fundingType: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE" | undefined,
    fundingSourceId: string | undefined,
    competence: string,
  ): Promise<{ fundingType: ExpenseFundingType; fundingSourceId: string | null }> {
    if (fundingType === "SHARED") {
      if (fundingSourceId) {
        throw new BadRequestException(
          "Saldo compartilhado não pode apontar para um salário específico.",
        );
      }
      return { fundingType: ExpenseFundingType.SHARED, fundingSourceId: null };
    }

    if (fundingType === "INCOME_SOURCE") {
      if (!fundingSourceId) {
        throw new BadRequestException("Selecione o salário que pagará esta conta.");
      }
      const source = await tx.incomeSource.findFirst({
        where: { id: fundingSourceId, workspaceId },
        include: {
          revisions: {
            where: { effectiveFrom: { lte: competence } },
            orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
            take: 1,
          },
        },
      });
      if (!source || !source.revisions[0]?.active) {
        throw new NotFoundException("Fonte de renda não encontrada ou inativa nesta competência.");
      }
      return { fundingType: ExpenseFundingType.INCOME_SOURCE, fundingSourceId: source.id };
    }

    if (fundingSourceId) {
      throw new BadRequestException(
        "Informe se a conta sai de um salário ou do saldo compartilhado.",
      );
    }
    return { fundingType: ExpenseFundingType.UNSPECIFIED, fundingSourceId: null };
  }

  private moneyCents(value: string): bigint {
    try {
      return parseMoneyToCents(value, true);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Valor inválido.");
    }
  }

  private encodeCursor(value: string): string {
    return Buffer.from(value).toString("base64url");
  }

  private decodeCursor(value: string): string {
    try {
      const decoded = Buffer.from(value, "base64url").toString("utf8");
      if (!decoded || decoded.length > 100) throw new Error("cursor");
      return decoded;
    } catch {
      throw new BadRequestException("Cursor inválido.");
    }
  }

  private hash(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }
}
