import { describe, expect, test } from "@jest/globals";
import type { CashMovement, MonthlyOccurrence } from "../../src/generated/prisma/client.js";
import {
  occurrenceStatus,
  residualCentsFor,
  settledCentsFor,
} from "../../src/modules/finance/domain/occurrence.js";

function occurrence(
  kind: "INCOME" | "EXPENSE",
  expectedCents: bigint | null,
  movements: Partial<CashMovement>[] = [],
) {
  return {
    id: "occ-1",
    workspaceId: "space-1",
    kind,
    competence: "2026-12",
    description: "Conta",
    category: null,
    expectedCents,
    expectedDate: new Date("2026-12-10T00:00:00.000Z"),
    incomeSourceId: null,
    expenseRuleId: null,
    recurring: false,
    cancelledAt: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    movements: movements.map((movement) => movement as CashMovement),
  } as MonthlyOccurrence & { movements: CashMovement[] };
}

describe("occurrence accounting", () => {
  test("treats signed income and expense settlements as positive progress", () => {
    const income = occurrence("INCOME", 100_000n, [{ signedAmountCents: 40_000n }]);
    const expense = occurrence("EXPENSE", 100_000n, [{ signedAmountCents: -40_000n }]);
    expect(settledCentsFor(income)).toBe(40_000n);
    expect(settledCentsFor(expense)).toBe(40_000n);
    expect(residualCentsFor(expense)).toBe(60_000n);
    expect(occurrenceStatus(expense)).toBe("PARTIAL");
  });

  test("a reversal returns the occurrence to its remaining balance", () => {
    const row = occurrence("INCOME", 100_000n, [
      { signedAmountCents: 100_000n },
      { signedAmountCents: -100_000n },
    ]);
    expect(settledCentsFor(row)).toBe(0n);
    expect(residualCentsFor(row)).toBe(100_000n);
    expect(occurrenceStatus(row)).toBe("PLANNED");
  });
});
