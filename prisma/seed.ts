import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../apps/api/src/generated/prisma/client.js";

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.resolve(rootDirectory, ".env") });

const databaseProvider = process.env.DATABASE_PROVIDER ?? "postgresql";
if (databaseProvider !== "postgresql" && databaseProvider !== "sqlite") {
  throw new Error("DATABASE_PROVIDER deve ser postgresql ou sqlite.");
}

const connectionString =
  databaseProvider === "sqlite" ? process.env.SQLITE_DATABASE_URL : process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    databaseProvider === "sqlite"
      ? "SQLITE_DATABASE_URL não foi configurada."
      : "DATABASE_URL não foi configurada.",
  );
}

const adapter =
  databaseProvider === "sqlite"
    ? new PrismaBetterSqlite3({ url: resolveSqliteUrl(connectionString) })
    : new PrismaPg({ connectionString, max: 3, connectionTimeoutMillis: 5_000 });
const prisma = new PrismaClient({ adapter });

function todayInSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function resolveSqliteUrl(value: string): string {
  if (!value.startsWith("file:")) throw new Error("SQLITE_DATABASE_URL deve começar com file:.");
  // The better-sqlite3 adapter strips `file:` and passes the remainder to the native driver.
  return `file:${path.resolve(rootDirectory, "prisma", value.slice("file:".length))}`;
}

function dateFor(competence: string, day: number): Date {
  const [year, month] = competence.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  const actualDay = Math.min(day, lastDay);
  return new Date(competence + "-" + String(actualDay).padStart(2, "0") + "T00:00:00.000Z");
}

function firstOfMonth(competence: string): Date {
  return new Date(competence + "-01T00:00:00.000Z");
}

async function seed(): Promise<void> {
  const today = todayInSaoPaulo();
  const competence = today.slice(0, 7);
  const settledBeforeOrToday = (expectedDay: number) =>
    dateFor(competence, Math.min(expectedDay, Number(today.slice(8, 10))));
  const actorId = process.env.DEMO_USER_ID ?? "demo-user";
  const workspaceId = process.env.DEMO_WORKSPACE_ID ?? "demo";

  await prisma.account.upsert({
    where: { issuer_subject: { issuer: "local-demo", subject: actorId } },
    create: {
      id: actorId,
      issuer: "local-demo",
      subject: actorId,
      email: "demo@saldo.local",
      displayName: "Demonstração",
    },
    update: { email: "demo@saldo.local", displayName: "Demonstração" },
  });

  await prisma.financialWorkspace.upsert({
    where: { id: workspaceId },
    create: {
      id: workspaceId,
      name: "Meu espaço financeiro",
      currency: "BRL",
      timezone: "America/Sao_Paulo",
    },
    update: { name: "Meu espaço financeiro", currency: "BRL", timezone: "America/Sao_Paulo" },
  });

  await prisma.membership.upsert({
    where: { workspaceId_accountId: { workspaceId, accountId: actorId } },
    create: { workspaceId, accountId: actorId, role: "OWNER" },
    update: { role: "OWNER" },
  });

  await prisma.openingBalance.upsert({
    where: { workspaceId },
    create: { workspaceId, amountCents: 50_000n, startDate: firstOfMonth(competence) },
    update: { amountCents: 50_000n, startDate: firstOfMonth(competence) },
  });

  const sources = [
    {
      id: "demo-income-primary",
      name: "Salário principal",
      expectedCents: 400_000n,
      expectedDay: 5,
    },
    {
      id: "demo-income-secondary",
      name: "Segundo salário",
      expectedCents: 200_000n,
      expectedDay: 8,
    },
  ];
  for (const source of sources) {
    const saved = await prisma.incomeSource.upsert({
      where: { id: source.id },
      create: { ...source, workspaceId, category: "Salário", active: true },
      update: { ...source, workspaceId, category: "Salário", active: true },
    });
    await prisma.incomeSourceRevision.upsert({
      where: { incomeSourceId_version: { incomeSourceId: saved.id, version: saved.version } },
      create: {
        workspaceId,
        incomeSourceId: saved.id,
        version: saved.version,
        effectiveFrom: competence,
        name: saved.name,
        expectedCents: saved.expectedCents,
        expectedDay: saved.expectedDay,
        category: saved.category,
        active: saved.active,
        createdBy: actorId,
      },
      update: {},
    });
    await prisma.monthlyOccurrence.upsert({
      where: { incomeSourceId_competence: { incomeSourceId: saved.id, competence } },
      create: {
        workspaceId,
        kind: "INCOME",
        competence,
        description: saved.name,
        category: saved.category,
        expectedCents: saved.expectedCents,
        expectedDate: dateFor(competence, saved.expectedDay),
        incomeSourceId: saved.id,
        recurring: true,
      },
      update: {
        description: saved.name,
        category: saved.category,
        expectedCents: saved.expectedCents,
        expectedDate: dateFor(competence, saved.expectedDay),
      },
    });
  }

  const rules = [
    {
      id: "demo-expense-rent",
      name: "Aluguel",
      category: "Moradia",
      expectedCents: 150_000n,
      dueDay: 6,
    },
    {
      id: "demo-expense-power",
      name: "Energia elétrica",
      category: "Casa",
      expectedCents: 20_000n,
      dueDay: 10,
    },
    {
      id: "demo-expense-internet",
      name: "Internet",
      category: "Serviços",
      expectedCents: 10_000n,
      dueDay: 12,
    },
    {
      id: "demo-expense-market",
      name: "Mercado do mês",
      category: "Alimentação",
      expectedCents: 50_000n,
      dueDay: 15,
    },
  ];
  for (const rule of rules) {
    const saved = await prisma.expenseRule.upsert({
      where: { id: rule.id },
      create: { ...rule, workspaceId, active: true },
      update: { ...rule, workspaceId, active: true },
    });
    await prisma.expenseRuleRevision.upsert({
      where: { expenseRuleId_version: { expenseRuleId: saved.id, version: saved.version } },
      create: {
        workspaceId,
        expenseRuleId: saved.id,
        version: saved.version,
        effectiveFrom: competence,
        name: saved.name,
        category: saved.category,
        expectedCents: saved.expectedCents,
        dueDay: saved.dueDay,
        fundingType: saved.fundingType,
        fundingSourceId: saved.fundingSourceId,
        active: saved.active,
        createdBy: actorId,
      },
      update: {},
    });
    await prisma.monthlyOccurrence.upsert({
      where: { expenseRuleId_competence: { expenseRuleId: saved.id, competence } },
      create: {
        workspaceId,
        kind: "EXPENSE",
        competence,
        description: saved.name,
        category: saved.category,
        expectedCents: saved.expectedCents,
        expectedDate: dateFor(competence, saved.dueDay),
        expenseRuleId: saved.id,
        recurring: true,
      },
      update: {
        description: saved.name,
        category: saved.category,
        expectedCents: saved.expectedCents,
        expectedDate: dateFor(competence, saved.dueDay),
      },
    });
  }

  const primary = await prisma.monthlyOccurrence.findUniqueOrThrow({
    where: {
      incomeSourceId_competence: {
        incomeSourceId: "demo-income-primary",
        competence,
      },
    },
  });
  const rent = await prisma.monthlyOccurrence.findUniqueOrThrow({
    where: {
      expenseRuleId_competence: {
        expenseRuleId: "demo-expense-rent",
        competence,
      },
    },
  });
  await prisma.cashMovement.upsert({
    where: {
      workspaceId_idempotencyKey: { workspaceId, idempotencyKey: "seed-demo-salary-" + competence },
    },
    create: {
      workspaceId,
      occurrenceId: primary.id,
      signedAmountCents: 400_000n,
      settledOn: settledBeforeOrToday(5),
      kind: "SETTLEMENT",
      idempotencyKey: "seed-demo-salary-" + competence,
      requestHash: "seed-" + competence + "-salary",
      actorId,
    },
    update: {},
  });
  await prisma.cashMovement.upsert({
    where: {
      workspaceId_idempotencyKey: { workspaceId, idempotencyKey: "seed-demo-rent-" + competence },
    },
    create: {
      workspaceId,
      occurrenceId: rent.id,
      signedAmountCents: -150_000n,
      settledOn: settledBeforeOrToday(6),
      kind: "SETTLEMENT",
      method: "Pix",
      idempotencyKey: "seed-demo-rent-" + competence,
      requestHash: "seed-" + competence + "-rent",
      actorId,
    },
    update: {},
  });

  process.stdout.write(
    "Cenário persistido para " + competence + " no workspace " + workspaceId + ".\n",
  );
}

seed()
  .catch((error: unknown) => {
    process.stderr.write(error instanceof Error ? (error.stack ?? error.message) : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
