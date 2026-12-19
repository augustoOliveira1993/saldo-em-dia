import "reflect-metadata";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Pool } from "pg";
import dotenv from "dotenv";
import { ProblemDetailsFilter } from "../../src/platform/errors/problem-details.filter.js";
import type { PrismaService } from "../../src/platform/database/prisma.service.js";

const actorId = "functional-test-user";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });

function competenceNow(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function shiftCompetence(competence: string, offset: number): string {
  const date = new Date(`${competence}-01T00:00:00.000Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

describe("finance API with PostgreSQL", () => {
  let container: StartedPostgreSqlContainer | undefined;
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const configuredDatabaseUrl = process.env.TEST_DATABASE_URL;
    const connectionString =
      configuredDatabaseUrl ??
      (await new PostgreSqlContainer("postgres:17-alpine")
        .withDatabase("saldo")
        .withUsername("saldo")
        .withPassword("saldo_test")
        .start()
        .then(async (started) => {
          container = started;
          return started.getConnectionUri();
        }));
    process.env.NODE_ENV = "test";
    process.env.AUTH_MODE = "demo";
    process.env.DATABASE_URL = connectionString;
    process.env.WEB_ORIGIN = "http://localhost:3000";
    process.env.DEMO_USER_ID = actorId;
    const pool = new Pool({ connectionString });
    const migrationRoot = resolve(process.cwd(), "../../prisma/migrations");
    const migrationDirectories = (await readdir(migrationRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const migrationDirectory of migrationDirectories) {
      const migration = await readFile(
        resolve(migrationRoot, migrationDirectory, "migration.sql"),
        "utf8",
      );
      await pool.query(migration);
    }
    await pool.end();

    const [{ AppModule }, { PrismaService: PrismaServiceClass }] = await Promise.all([
      import("../../src/app.module.js"),
      import("../../src/platform/database/prisma.service.js"),
    ]);
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter({ logger: false }),
    );
    app.setGlobalPrefix("api/v1");
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new ProblemDetailsFilter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    prisma = app.get(PrismaServiceClass);
    await prisma.account.create({
      data: { id: actorId, issuer: "local-demo", subject: actorId, email: "test@saldo.local" },
    });
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  }, 30_000);

  async function request(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method,
        url: `/api/v1${path}`,
        headers: {
          "x-demo-actor": actorId,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...headers,
        },
        ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
      });
    return {
      status: response.statusCode,
      body: response.body ? (JSON.parse(response.body) as Record<string, unknown>) : {},
    };
  }

  async function createWorkspace(openingBalance: string, name: string) {
    const response = await request("POST", "/workspaces", {
      name,
      openingBalance,
      startDate: `${competenceNow()}-01`,
    });
    expect(response.status).toBe(201);
    return String(response.body.id);
  }

  test("produces the agreed monthly financial acceptance values", async () => {
    const workspaceId = await createWorkspace("3000.00", "Aceite financeiro");
    await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Receita prevista",
      amount: "2000.00",
      expectedDay: 20,
      category: "Serviço",
      competence: competenceNow(),
    });
    await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Conta prevista",
      amount: "800.00",
      dueDay: 25,
      category: "Casa",
      competence: competenceNow(),
    });

    const response = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${competenceNow()}/summary`,
    );
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      availableNow: "3000.00",
      toReceive: "2000.00",
      toPay: "800.00",
      projectedBalance: "4200.00",
    });
  });

  test("returns annual cashflow details and consecutive recurring expense increases", async () => {
    const current = competenceNow();
    const previous = shiftCompetence(current, -1);
    const comparisonBase = shiftCompetence(current, -2);
    const year = Number(current.slice(0, 4));
    const createdWorkspace = await request("POST", "/workspaces", {
      name: "Análise financeira anual",
      openingBalance: "1000.00",
      startDate: `${comparisonBase}-01`,
    });
    expect(createdWorkspace.status).toBe(201);
    const workspaceId = String(createdWorkspace.body.id);

    const income = await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Receita recebida em outro mês",
      amount: "700.00",
      expectedDay: 10,
      competence: previous,
    });
    const expense = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Conta com aumento anual",
      category: "Moradia",
      amount: "200.00",
      dueDay: 15,
      competence: previous,
    });
    const selectedExpense = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Conta entre meses selecionados",
      category: "Serviços",
      amount: "100.00",
      dueDay: 20,
      competence: comparisonBase,
    });
    expect(income.status).toBe(201);
    expect(expense.status).toBe(201);
    expect(selectedExpense.status).toBe(201);

    const expenseRule = await prisma.expenseRule.findFirstOrThrow({
      where: { workspaceId, name: "Conta com aumento anual" },
    });
    const generated = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${current}/generate`,
    );
    expect(generated.status).toBe(201);
    const currentExpense = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, expenseRuleId: expenseRule.id, competence: current },
    });
    const revised = await request(
      "PATCH",
      `/workspaces/${workspaceId}/expense-rules/${expenseRule.id}`,
      { version: 1, effectiveFrom: current, amount: "250.00" },
    );
    expect(revised.status).toBe(200);
    const selectedExpenseRule = await prisma.expenseRule.findFirstOrThrow({
      where: { workspaceId, name: "Conta entre meses selecionados" },
    });
    const selectedExpenseRevision = await request(
      "PATCH",
      `/workspaces/${workspaceId}/expense-rules/${selectedExpenseRule.id}`,
      { version: 1, effectiveFrom: current, amount: "130.00" },
    );
    expect(selectedExpenseRevision.status).toBe(200);

    const received = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(income.body.id)}/settlements`,
      { amount: "700.00", settledOn: today() },
      { "idempotency-key": "functional-annual-receipt-key" },
    );
    const paid = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${currentExpense.id}/settlements`,
      { amount: "100.00", settledOn: today() },
      { "idempotency-key": "functional-annual-payment-key" },
    );
    expect(received.status).toBe(201);
    expect(paid.status).toBe(201);

    const report = await request("GET", `/workspaces/${workspaceId}/annual-overview?year=${year}`);
    expect(report.status).toBe(200);
    expect(report.body).toMatchObject({
      year,
      totals: {
        received: "700.00",
        paid: "100.00",
        netFlow: "600.00",
        availableBalance: "1600.00",
      },
    });
    expect(report.body.expenseIncreases).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          expenseRuleId: expenseRule.id,
          previousCompetence: previous,
          competence: current,
          previousAmount: "200.00",
          currentAmount: "250.00",
          increaseAmount: "50.00",
          increasePercent: 25,
        }),
      ]),
    );
    const selectedComparison = await request(
      "GET",
      `/workspaces/${workspaceId}/annual-overview/expense-increases?fromCompetence=${comparisonBase}&toCompetence=${current}`,
    );
    expect(selectedComparison.status).toBe(200);
    expect(selectedComparison.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          expenseRuleId: selectedExpenseRule.id,
          previousCompetence: comparisonBase,
          competence: current,
          previousAmount: "100.00",
          currentAmount: "130.00",
          increaseAmount: "30.00",
          increasePercent: 30,
        }),
      ]),
    );
    const reportMonths = report.body.months as {
      summary: { competence: string; received: string; paid: string };
      movements: { occurrenceId: string }[];
      occurrences: { id: string; expenseRuleId: string | null }[];
    }[];
    const currentMonth = reportMonths.find((month) => month.summary.competence === current);
    expect(currentMonth?.summary).toMatchObject({ received: "700.00", paid: "100.00" });
    expect(currentMonth?.movements).toHaveLength(2);
    expect(currentMonth?.occurrences).toEqual(
      expect.arrayContaining([expect.objectContaining({ expenseRuleId: expenseRule.id })]),
    );

    const invalidYear = await request(
      "GET",
      `/workspaces/${workspaceId}/annual-overview?year=1800`,
    );
    expect(invalidYear.status).toBe(400);
    const invalidComparison = await request(
      "GET",
      `/workspaces/${workspaceId}/annual-overview/expense-increases?fromCompetence=${current}&toCompetence=${comparisonBase}`,
    );
    expect(invalidComparison.status).toBe(400);
  });

  test("persists a partial settlement, makes retries idempotent, and records reversals", async () => {
    const workspaceId = await createWorkspace("0.00", "Liquidação parcial");
    const source = await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Projeto",
      amount: "1000.00",
      expectedDay: 18,
      competence: competenceNow(),
    });
    expect(source.status).toBe(201);
    const occurrenceId = String(source.body.id);
    const settlement = { amount: "400.00", settledOn: today(), method: "Pix" };
    const key = "functional-partial-settlement-1";
    const first = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
      settlement,
      { "idempotency-key": key },
    );
    const retry = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
      settlement,
      { "idempotency-key": key },
    );
    expect(first.status).toBe(201);
    expect(retry.body.id).toBe(first.body.id);

    const occurrences = await request(
      "GET",
      `/workspaces/${workspaceId}/occurrences?month=${competenceNow()}`,
    );
    expect((occurrences.body.items as Array<Record<string, unknown>>)[0]).toMatchObject({
      status: "PARTIAL",
      settledAmount: "400.00",
      remainingAmount: "600.00",
    });
    const conflict = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
      { ...settlement, amount: "601.00" },
      { "idempotency-key": "functional-overpayment-key" },
    );
    expect(conflict.status).toBe(409);

    const reversed = await request(
      "POST",
      `/workspaces/${workspaceId}/movements/${String(first.body.id)}/reversals`,
      { reason: "Registro de teste incorreto" },
      { "idempotency-key": "functional-reversal-key-1" },
    );
    expect(reversed.status).toBe(201);
    const history = await request(
      "GET",
      `/workspaces/${workspaceId}/movements?month=${competenceNow()}`,
    );
    expect(history.body).toEqual(expect.objectContaining({ items: expect.any(Array) }));
    expect(
      (history.body.items as Array<Record<string, unknown>>).map((movement) => movement.kind),
    ).toEqual(expect.arrayContaining(["SETTLEMENT", "REVERSAL"]));
    expect(
      (history.body.items as Array<Record<string, unknown>>).find(
        (movement) => movement.kind === "SETTLEMENT",
      )?.reversed,
    ).toBe(true);
  });

  test("serializes concurrent settlements and rejects an amount above the remaining value", async () => {
    const workspaceId = await createWorkspace("0.00", "Concorrência");
    const source = await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Serviço",
      amount: "1000.00",
      expectedDay: 19,
      competence: competenceNow(),
    });
    const occurrenceId = String(source.body.id);
    const post = (key: string) =>
      request(
        "POST",
        `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
        { amount: "700.00", settledOn: today() },
        { "idempotency-key": key },
      );
    const results = await Promise.all([
      post("functional-concurrent-key-1"),
      post("functional-concurrent-key-2"),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  });

  test("edits only an open plan, rejects stale versions, and hides cross-workspace records", async () => {
    const workspaceId = await createWorkspace("0.00", "Edição planejada");
    const otherWorkspaceId = await createWorkspace("0.00", "Outro espaço");
    const created = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
      kind: "EXPENSE",
      description: "Conta original",
      amount: "250.00",
      expectedDate: today(),
      competence: competenceNow(),
    });
    expect(created.status).toBe(201);
    const occurrenceId = String(created.body.id);
    const version = Number(created.body.version);

    const edited = await request(
      "PATCH",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}`,
      { version, amount: "275.00", description: "Conta revisada" },
    );
    expect(edited.status).toBe(200);
    expect(edited.body).toMatchObject({
      description: "Conta revisada",
      expectedAmount: "275.00",
      version: version + 1,
    });

    const stale = await request("PATCH", `/workspaces/${workspaceId}/occurrences/${occurrenceId}`, {
      version,
      amount: "300.00",
    });
    expect(stale.status).toBe(409);

    const crossWorkspace = await request(
      "PATCH",
      `/workspaces/${otherWorkspaceId}/occurrences/${occurrenceId}`,
      { version: version + 1, amount: "300.00" },
    );
    expect(crossWorkspace.status).toBe(404);

    const settledPlan = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
      kind: "INCOME",
      description: "Receita com liquidação",
      amount: "100.00",
      expectedDate: today(),
      competence: competenceNow(),
    });
    const settlement = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(settledPlan.body.id)}/settlements`,
      { amount: "25.00", settledOn: today() },
      { "idempotency-key": "functional-edit-settlement-key" },
    );
    expect(settlement.status).toBe(201);
    const editSettled = await request(
      "PATCH",
      `/workspaces/${workspaceId}/occurrences/${String(settledPlan.body.id)}`,
      { version: Number(settledPlan.body.version), amount: "125.00" },
    );
    expect(editSettled.status).toBe(409);
  });

  test("cancels logically after reversal and does not regenerate the canceled occurrence", async () => {
    const workspaceId = await createWorkspace("0.00", "Cancelamento lógico");
    const rule = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Conta recorrente cancelável",
      category: "Casa",
      amount: "100.00",
      dueDay: 20,
      competence: competenceNow(),
    });
    expect(rule.status).toBe(201);
    const occurrenceId = String(rule.body.id);
    const version = Number(rule.body.version);

    const settlement = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
      { amount: "40.00", settledOn: today() },
      { "idempotency-key": "functional-cancel-settlement-key" },
    );
    expect(settlement.status).toBe(201);

    const blockedCancel = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/cancellation`,
      { version },
    );
    expect(blockedCancel.status).toBe(409);

    const reversal = await request(
      "POST",
      `/workspaces/${workspaceId}/movements/${String(settlement.body.id)}/reversals`,
      { reason: "Estorno antes do cancelamento" },
      { "idempotency-key": "functional-cancel-reversal-key" },
    );
    expect(reversal.status).toBe(201);

    const cancelled = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${occurrenceId}/cancellation`,
      { version },
    );
    expect(cancelled.status).toBe(201);
    expect(cancelled.body).toMatchObject({ id: occurrenceId, status: "CANCELLED" });

    const duplicateGeneration = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${competenceNow()}/generate`,
    );
    expect(duplicateGeneration.body.created).toBe(0);
    const history = await request(
      "GET",
      `/workspaces/${workspaceId}/occurrences?month=${competenceNow()}&status=all`,
    );
    expect(history.body.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: occurrenceId, status: "CANCELLED" })]),
    );
    expect(await prisma.monthlyOccurrence.count({ where: { id: occurrenceId, workspaceId } })).toBe(
      1,
    );
    expect(await prisma.cashMovement.count({ where: { occurrenceId, workspaceId } })).toBe(2);
    expect(
      await prisma.auditEvent.count({
        where: { workspaceId, action: "occurrence.cancelled", resourceId: occurrenceId },
      }),
    ).toBe(1);
  });

  test("applies recurrence revisions only to current open occurrences and future generations", async () => {
    const workspaceId = await createWorkspace("0.00", "Revisões recorrentes");
    const current = competenceNow();
    const previous = shiftCompetence(current, -1);
    const next = shiftCompetence(current, 1);
    const afterNext = shiftCompetence(current, 2);
    const source = await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Salário com revisão",
      amount: "400.00",
      expectedDay: 10,
      competence: previous,
    });
    expect(source.status).toBe(201);
    const sourceRecord = await prisma.incomeSource.findFirstOrThrow({
      where: { workspaceId, name: "Salário com revisão" },
    });
    const sourceId = sourceRecord.id;
    const rule = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Despesa com revisão",
      category: "Casa",
      amount: "600.00",
      dueDay: 22,
      competence: previous,
    });
    expect(rule.status).toBe(201);
    const ruleRecord = await prisma.expenseRule.findFirstOrThrow({
      where: { workspaceId, name: "Despesa com revisão" },
    });
    const ruleId = ruleRecord.id;
    const closePrevious = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${previous}/close`,
      { confirmPending: true },
    );
    expect(closePrevious.status).toBe(201);
    const editClosedOccurrence = await request(
      "PATCH",
      `/workspaces/${workspaceId}/occurrences/${String(source.body.id)}`,
      { version: Number(source.body.version), amount: "450.00" },
    );
    expect(editClosedOccurrence.status).toBe(409);
    await request("POST", `/workspaces/${workspaceId}/months/${current}/generate`);
    await request("POST", `/workspaces/${workspaceId}/months/${next}/generate`);

    const currentOccurrence = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, incomeSourceId: sourceId, competence: current },
    });
    const nextOccurrence = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, incomeSourceId: sourceId, competence: next },
    });
    const previousExpense = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, expenseRuleId: ruleId, competence: previous },
    });
    const currentExpense = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, expenseRuleId: ruleId, competence: current },
    });
    const nextExpense = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, expenseRuleId: ruleId, competence: next },
    });
    await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${currentOccurrence.id}/settlements`,
      { amount: "100.00", settledOn: today() },
      { "idempotency-key": "functional-revision-settlement-key" },
    );
    const revised = await request(
      "PATCH",
      `/workspaces/${workspaceId}/income-sources/${sourceId}`,
      {
        version: 1,
        effectiveFrom: current,
        amount: "550.00",
        expectedDay: 15,
      },
    );
    expect(revised.status).toBe(200);
    expect(revised.body).toMatchObject({ amount: "550.00", version: 2, effectiveFrom: current });

    const historyOccurrence = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, incomeSourceId: sourceId, competence: previous },
    });
    const currentAfterRevision = await prisma.monthlyOccurrence.findUniqueOrThrow({
      where: { id: currentOccurrence.id },
    });
    const nextAfterRevision = await prisma.monthlyOccurrence.findUniqueOrThrow({
      where: { id: nextOccurrence.id },
    });
    expect(historyOccurrence.expectedCents).toBe(40_000n);
    expect(currentAfterRevision.expectedCents).toBe(40_000n);
    expect(nextAfterRevision.expectedCents).toBe(55_000n);

    const revisedRule = await request(
      "PATCH",
      `/workspaces/${workspaceId}/expense-rules/${ruleId}`,
      { version: 1, effectiveFrom: current, amount: "800.00" },
    );
    expect(revisedRule.status).toBe(200);
    expect(revisedRule.body).toMatchObject({
      amount: "800.00",
      version: 2,
      effectiveFrom: current,
    });
    const previousExpenseAfterRevision = await prisma.monthlyOccurrence.findUniqueOrThrow({
      where: { id: previousExpense.id },
    });
    const currentExpenseAfterRevision = await prisma.monthlyOccurrence.findUniqueOrThrow({
      where: { id: currentExpense.id },
    });
    const nextExpenseAfterRevision = await prisma.monthlyOccurrence.findUniqueOrThrow({
      where: { id: nextExpense.id },
    });
    expect(previousExpenseAfterRevision.expectedCents).toBe(60_000n);
    expect(currentExpenseAfterRevision.expectedCents).toBe(80_000n);
    expect(nextExpenseAfterRevision.expectedCents).toBe(80_000n);

    const generated = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${afterNext}/generate`,
    );
    expect(generated.body.created).toBe(2);
    const futureOccurrence = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, incomeSourceId: sourceId, competence: afterNext },
    });
    expect(futureOccurrence.expectedCents).toBe(55_000n);
    expect(futureOccurrence.expectedDate.toISOString().slice(0, 10)).toBe(`${afterNext}-15`);
    const futureExpense = await prisma.monthlyOccurrence.findFirstOrThrow({
      where: { workspaceId, expenseRuleId: ruleId, competence: afterNext },
    });
    expect(futureExpense.expectedCents).toBe(80_000n);
  });

  test("deactivates a recurrence without deleting its existing occurrence", async () => {
    const workspaceId = await createWorkspace("0.00", "Desativação de recorrência");
    const current = competenceNow();
    const future = shiftCompetence(current, 1);
    const rule = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Assinatura a desativar",
      category: "Serviços",
      amount: "50.00",
      dueDay: 12,
      competence: current,
    });
    expect(rule.status).toBe(201);
    const ruleRecord = await prisma.expenseRule.findFirstOrThrow({
      where: { workspaceId, name: "Assinatura a desativar" },
    });
    const ruleId = ruleRecord.id;
    const occurrenceId = String(rule.body.id);

    const deactivated = await request(
      "PATCH",
      `/workspaces/${workspaceId}/expense-rules/${ruleId}`,
      {
        version: 1,
        effectiveFrom: current,
        active: false,
      },
    );
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.active).toBe(false);

    const generated = await request("POST", `/workspaces/${workspaceId}/months/${future}/generate`);
    expect(generated.body.created).toBe(0);
    expect(await prisma.monthlyOccurrence.count({ where: { id: occurrenceId, workspaceId } })).toBe(
      1,
    );
  });

  test("isolates workspace data and assigns payments to the actual settlement month", async () => {
    const firstWorkspace = await createWorkspace("0.00", "Espaço isolado A");
    const secondWorkspace = await createWorkspace("0.00", "Espaço isolado B");
    const previousMonthDate = new Date(`${competenceNow()}-01T00:00:00.000Z`);
    previousMonthDate.setUTCMonth(previousMonthDate.getUTCMonth() - 1);
    const previousCompetence = `${previousMonthDate.getUTCFullYear()}-${String(previousMonthDate.getUTCMonth() + 1).padStart(2, "0")}`;
    const source = await request("POST", `/workspaces/${firstWorkspace}/income-sources`, {
      name: "Recebimento retroativo",
      amount: "250.00",
      expectedDay: 12,
      competence: previousCompetence,
    });
    const settled = await request(
      "POST",
      `/workspaces/${firstWorkspace}/occurrences/${String(source.body.id)}/settlements`,
      { amount: "250.00", settledOn: today() },
      { "idempotency-key": "functional-cross-month-key-1" },
    );
    expect(settled.status).toBe(201);
    const currentSummary = await request(
      "GET",
      `/workspaces/${firstWorkspace}/months/${competenceNow()}/summary`,
    );
    expect(currentSummary.body.received).toBe("250.00");
    const isolated = await request(
      "GET",
      `/workspaces/${secondWorkspace}/occurrences?month=${competenceNow()}`,
    );
    expect(isolated.body.items).toEqual([]);
  });

  test("forecasts overdue entries and the lowest balance across competences", async () => {
    const workspaceId = await createWorkspace("100.00", "Previsão do mês");
    const currentMonth = competenceNow();
    const previousMonth = shiftCompetence(currentMonth, -1);
    const nextMonth = shiftCompetence(currentMonth, 1);
    const create = (
      kind: "INCOME" | "EXPENSE",
      description: string,
      amount: string,
      expectedDate: string,
    ) =>
      request("POST", `/workspaces/${workspaceId}/occurrences`, {
        kind,
        description,
        amount,
        expectedDate,
        competence: expectedDate.slice(0, 7),
      });
    const overdue = await create("EXPENSE", "Conta atrasada", "60.00", `${previousMonth}-10`);
    expect(overdue.status).toBe(201);
    await create("EXPENSE", "Conta futura", "90.00", `${nextMonth}-01`);
    await create("INCOME", "Receita futura", "200.00", `${nextMonth}-05`);

    const current = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${currentMonth}/forecast`,
    );
    expect(current.status).toBe(200);
    expect(current.body).toMatchObject({
      today: today(),
      items: [{ description: "Conta atrasada", competence: previousMonth, overdue: true }],
      overdue: { count: 1, toPay: "60.00", toReceive: "0.00" },
      balance: [
        { date: today(), balance: "100.00" },
        { date: today(), balance: "40.00" },
      ],
      lowestBalance: { date: today(), balance: "40.00" },
    });

    const next = await request("GET", `/workspaces/${workspaceId}/months/${nextMonth}/forecast`);
    expect(next.body.lowestBalance).toEqual({ date: `${nextMonth}-01`, balance: "-50.00" });
    const nextSummary = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${nextMonth}/summary`,
    );
    const nextBalance = next.body.balance as { date: string; balance: string }[];
    expect(nextBalance.at(-1)).toEqual({ date: `${nextMonth}-05`, balance: "150.00" });
    expect(nextSummary.body.projectedBalance).toBe("150.00");

    const previous = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${previousMonth}/forecast`,
    );
    expect(previous.body).toMatchObject({ balance: [], lowestBalance: null });
    expect(previous.body.items).toHaveLength(1);

    const settled = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(overdue.body.id)}/settlements`,
      { amount: "60.00", settledOn: today() },
      { "idempotency-key": "functional-forecast-key-1" },
    );
    expect(settled.status).toBe(201);
    const afterPayment = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${currentMonth}/forecast`,
    );
    expect(afterPayment.body).toMatchObject({
      items: [],
      overdue: { count: 0, toPay: "0.00" },
      balance: [{ date: today(), balance: "40.00" }],
    });
  });

  test("lists a month by urgency with totals and earlier overdue entries", async () => {
    const workspaceId = await createWorkspace("100.00", "Contas por urgência");
    const currentMonth = competenceNow();
    const previousMonth = shiftCompetence(currentMonth, -1);
    const create = async (kind: "INCOME" | "EXPENSE", description: string, amount: string) => {
      const created = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
        kind,
        description,
        amount,
        expectedDate: `${previousMonth}-10`,
        competence: previousMonth,
      });
      expect(created.status).toBe(201);
      return created.body;
    };
    const settle = async (occurrenceId: unknown, amount: string, key: string) => {
      const settled = await request(
        "POST",
        `/workspaces/${workspaceId}/occurrences/${String(occurrenceId)}/settlements`,
        { amount, settledOn: today() },
        { "idempotency-key": key },
      );
      expect(settled.status).toBe(201);
    };
    const partial = await create("EXPENSE", "Conta parcial", "60.00");
    const paid = await create("EXPENSE", "Conta paga", "30.00");
    const cancelled = await create("EXPENSE", "Conta cancelada", "10.00");
    await create("INCOME", "Receita do mês", "5.00");
    await settle(partial.id, "20.00", "functional-ledger-key-1");
    await settle(paid.id, "30.00", "functional-ledger-key-2");
    const cancellation = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(cancelled.id)}/cancellation`,
      { version: cancelled.version },
    );
    expect(cancellation.status).toBe(201);

    const previous = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${previousMonth}/ledger?kind=EXPENSE`,
    );
    expect(previous.status).toBe(200);
    expect(previous.body).toMatchObject({
      today: today(),
      monthStatus: "OPEN",
      groups: [
        { urgency: "OVERDUE", count: 1, total: "40.00" },
        { urgency: "SETTLED", count: 1, total: "30.00" },
        { urgency: "CANCELLED", count: 1, total: null },
      ],
      totals: { expected: "90.00", settled: "50.00", open: "40.00" },
      earlierOverdue: { count: 0, total: "0.00" },
    });
    expect(previous.body.items).toHaveLength(3);

    const current = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${currentMonth}/ledger?kind=EXPENSE`,
    );
    expect(current.body).toMatchObject({
      items: [],
      groups: [],
      totals: { expected: "0.00", settled: "0.00", open: "0.00" },
      earlierOverdue: { count: 1, total: "40.00" },
    });

    const withoutKind = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${currentMonth}/ledger`,
    );
    expect(withoutKind.status).toBe(400);
  });

  test("sums planned bills by funding source", async () => {
    const workspaceId = await createWorkspace("0.00", "Contas por origem");
    const month = competenceNow();
    const income = await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Salário A",
      amount: "1000.00",
      expectedDay: 5,
      competence: month,
    });
    expect(income.status).toBe(201);
    const sources = await request("GET", `/workspaces/${workspaceId}/income-sources`);
    const sourceId = String((sources.body.items as { id: string }[])[0]!.id);
    const createExpense = async (amount: string, competence: string, funding: object) => {
      const created = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
        kind: "EXPENSE",
        description: `Conta ${amount}`,
        amount,
        expectedDate: `${competence}-10`,
        competence,
        ...funding,
      });
      expect(created.status).toBe(201);
      return created.body;
    };
    const salary = { fundingType: "INCOME_SOURCE", fundingSourceId: sourceId };
    await createExpense("300.00", month, salary);
    await createExpense("900.00", month, salary);
    await createExpense("50.00", month, { fundingType: "SHARED" });
    await createExpense("20.00", month, {});
    const cancelled = await createExpense("70.00", month, salary);
    await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(cancelled.id)}/cancellation`,
      { version: cancelled.version },
    );
    const settled = await request(
      "POST",
      `/workspaces/${workspaceId}/occurrences/${String(income.body.id)}/settlements`,
      { amount: "400.00", settledOn: today() },
      { "idempotency-key": "functional-funding-key-1" },
    );
    expect(settled.status).toBe(201);

    const funding = await request("GET", `/workspaces/${workspaceId}/months/${month}/funding`);
    expect(funding.status).toBe(200);
    expect(funding.body).toMatchObject({
      sources: [
        {
          id: sourceId,
          name: "Salário A",
          income: { expected: "1000.00", received: "400.00", status: "PARTIAL" },
          bills: { count: 2, incomplete: 0, total: "1200.00" },
          remaining: "-200.00",
        },
      ],
      shared: { count: 1, total: "50.00" },
      unspecified: { count: 1, total: "20.00" },
    });

    // Sem receita da fonte no mês, não há sobra para calcular.
    const nextMonth = shiftCompetence(month, 1);
    await createExpense("80.00", nextMonth, salary);
    const next = await request("GET", `/workspaces/${workspaceId}/months/${nextMonth}/funding`);
    expect(next.body.sources).toMatchObject([
      { name: "Salário A", income: null, bills: { count: 1, total: "80.00" }, remaining: null },
    ]);
  });

  test("returns the whole cash flow of a month with the balance of each day", async () => {
    const month = shiftCompetence(competenceNow(), -1);
    const workspace = await request("POST", "/workspaces", {
      name: "Fluxo de caixa",
      openingBalance: "100.00",
      startDate: `${month}-01`,
    });
    const workspaceId = String(workspace.body.id);
    const createOccurrence = async (kind: string, amount: string) => {
      const created = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
        kind,
        description: `Fluxo ${kind}`,
        amount,
        expectedDate: `${month}-10`,
        competence: month,
      });
      expect(created.status).toBe(201);
      return String(created.body.id);
    };
    const settle = async (occurrenceId: string, amount: string, settledOn: string, key: string) => {
      const settled = await request(
        "POST",
        `/workspaces/${workspaceId}/occurrences/${occurrenceId}/settlements`,
        { amount, settledOn },
        { "idempotency-key": key },
      );
      expect(settled.status).toBe(201);
      return String(settled.body.id);
    };

    const bill = await createOccurrence("EXPENSE", "60.00");
    // Mais registros do que uma página da lista de movimentações comporta.
    for (let index = 0; index < 55; index += 1) {
      await settle(bill, "1.00", `${month}-05`, `functional-cash-flow-${index}`);
    }
    const income = await createOccurrence("INCOME", "500.00");
    await settle(income, "200.00", `${month}-03`, "functional-cash-flow-income");

    const flow = await request("GET", `/workspaces/${workspaceId}/months/${month}/cash-flow`);
    expect(flow.status).toBe(200);
    expect(flow.body).toMatchObject({
      openingBalance: "100.00",
      received: "200.00",
      paid: "55.00",
      closingBalance: "245.00",
      days: [
        { date: `${month}-03`, balance: "300.00", movements: [{ signedAmount: "200.00" }] },
        { date: `${month}-05`, balance: "245.00" },
      ],
    });
    const days = flow.body.days as { movements: { id: string }[] }[];
    expect(days[1]!.movements).toHaveLength(55);

    // O estorno volta ao saldo, mas as duas movimentações continuam visíveis.
    const reversal = await request(
      "POST",
      `/workspaces/${workspaceId}/movements/${days[1]!.movements[0]!.id}/reversals`,
      { reason: "Correção" },
      { "idempotency-key": "functional-cash-flow-reversal" },
    );
    expect(reversal.status).toBe(201);
    const reversedOn = String(reversal.body.settledOn);
    const after = await request(
      "GET",
      `/workspaces/${workspaceId}/months/${reversedOn.slice(0, 7)}/cash-flow`,
    );
    expect(after.body).toMatchObject({ closingBalance: "246.00" });
    expect((after.body.days as { date: string }[]).at(-1)).toMatchObject({
      date: reversedOn,
      balance: "246.00",
    });

    const invalid = await request("GET", `/workspaces/${workspaceId}/months/2026-13/cash-flow`);
    expect(invalid.status).toBe(400);
  });

  test("sums the active monthly rules", async () => {
    const workspaceId = await createWorkspace("0.00", "Totais das recorrências");
    const month = competenceNow();
    const totals = () => request("GET", `/workspaces/${workspaceId}/recurrence-totals`);
    expect((await totals()).body).toEqual({
      income: "0.00",
      expenses: "0.00",
      remaining: "0.00",
    });

    await request("POST", `/workspaces/${workspaceId}/income-sources`, {
      name: "Salário",
      amount: "1000.00",
      expectedDay: 5,
      competence: month,
    });
    for (const amount of ["300.00", "900.50"]) {
      const created = await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
        name: `Conta ${amount}`,
        category: "Moradia",
        amount,
        dueDay: 10,
        competence: month,
      });
      expect(created.status).toBe(201);
    }
    expect((await totals()).body).toEqual({
      income: "1000.00",
      expenses: "1200.50",
      remaining: "-200.50",
    });

    const rules = await request("GET", `/workspaces/${workspaceId}/expense-rules`);
    const rule = (rules.body.items as { id: string; version: number; amount: string }[]).find(
      (item) => item.amount === "900.50",
    )!;
    const removed = await request("PATCH", `/workspaces/${workspaceId}/expense-rules/${rule.id}`, {
      version: rule.version,
      effectiveFrom: month,
      active: false,
    });
    expect(removed.status).toBe(200);
    expect((await totals()).body).toMatchObject({ expenses: "300.00", remaining: "700.00" });
  });

  test.each([
    ["expense-rules", { dueDay: 12, category: "Serviços" }],
    ["income-sources", { expectedDay: 12 }],
  ])("removes %s even when a change is already scheduled", async (path, fields) => {
    const workspaceId = await createWorkspace("0.00", `Remoção com alteração agendada ${path}`);
    const current = competenceNow();
    const next = shiftCompetence(current, 1);
    const base = `/workspaces/${workspaceId}`;
    const created = await request("POST", `${base}/${path}`, {
      name: "Recorrência agendada",
      amount: "80.00",
      competence: current,
      ...fields,
    });
    expect(created.status).toBe(201);
    const list = await request("GET", `${base}/${path}`);
    const [rule] = list.body.items as { id: string; version: number }[];
    const patch = (version: number, change: object) =>
      request("PATCH", `${base}/${path}/${rule!.id}`, { version, ...change });

    const scheduled = await patch(rule!.version, { effectiveFrom: next, amount: "100.00" });
    expect(scheduled.status).toBe(200);
    const removed = await patch(rule!.version + 1, { effectiveFrom: current, active: false });
    expect(removed.status).toBe(200);
    expect(removed.body.active).toBe(false);
    const generated = await request("POST", `${base}/months/${next}/generate`);
    expect(generated.body.created).toBe(0);

    const restored = await patch(rule!.version + 2, { effectiveFrom: current, active: true });
    expect(restored.body).toMatchObject({ active: true, amount: "100.00" });
    const regenerated = await request("POST", `${base}/months/${next}/generate`);
    expect(regenerated.body.created).toBe(1);
  });

  test("requires confirmation to close with pending items and reopens with an audit reason", async () => {
    const workspaceId = await createWorkspace("500.00", "Fechamento de mês");
    const currentMonth = competenceNow();
    await request("POST", `/workspaces/${workspaceId}/expense-rules`, {
      name: "Conta pendente",
      category: "Casa",
      amount: "100.00",
      dueDay: 20,
      competence: currentMonth,
    });
    const closeWithoutConfirmation = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${currentMonth}/close`,
      { confirmPending: false },
    );
    expect(closeWithoutConfirmation.status).toBe(409);
    const close = await request("POST", `/workspaces/${workspaceId}/months/${currentMonth}/close`, {
      confirmPending: true,
    });
    expect(close.status).toBe(201);
    const locked = await request("POST", `/workspaces/${workspaceId}/occurrences`, {
      kind: "EXPENSE",
      description: "Conta nova",
      amount: "5.00",
      expectedDate: `${currentMonth}-27`,
      competence: currentMonth,
    });
    expect(locked.status).toBe(409);
    const reopen = await request(
      "POST",
      `/workspaces/${workspaceId}/months/${currentMonth}/reopen`,
      { reason: "Corrigir os dados do mês" },
    );
    expect(reopen.status).toBe(201);
    expect(reopen.body.status).toBe("OPEN");
    const auditCount = await prisma.auditEvent.count({
      where: { workspaceId, action: { in: ["month.closed", "month.reopened"] } },
    });
    expect(auditCount).toBe(2);
  });
});
