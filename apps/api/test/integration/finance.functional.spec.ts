import "reflect-metadata";
import { readFile } from "node:fs/promises";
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
    const migration = await readFile(
      resolve(process.cwd(), "../../prisma/migrations/20261208000000_initial/migration.sql"),
      "utf8",
    );
    await pool.query(migration);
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
