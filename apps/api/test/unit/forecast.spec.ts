import { describe, expect, test } from "@jest/globals";
import { lowestBalance, projectBalance } from "../../src/modules/finance/domain/forecast.js";

describe("balance forecast", () => {
  test("moves overdue entries to the first date and nets entries of the same day", () => {
    const points = projectBalance(10_000n, "2026-12-19", "2026-12-19", [
      { date: "2026-12-21", signedCents: 50_000n },
      { date: "2026-12-10", signedCents: -3_000n },
      { date: "2026-11-28", signedCents: -2_000n },
      { date: "2026-12-21", signedCents: -20_000n },
    ]);
    expect(points).toEqual([
      { date: "2026-12-19", balanceCents: 10_000n },
      { date: "2026-12-19", balanceCents: 5_000n },
      { date: "2026-12-21", balanceCents: 35_000n },
    ]);
    expect(lowestBalance(points)).toEqual({ date: "2026-12-19", balanceCents: 5_000n });
  });

  test("keeps the first of equal lows and supports a negative balance", () => {
    const points = projectBalance(1_000n, "2026-11-30", "2026-12-01", [
      { date: "2026-12-05", signedCents: -2_500n },
      { date: "2026-12-08", signedCents: 500n },
      { date: "2026-12-09", signedCents: -500n },
    ]);
    expect(lowestBalance(points)).toEqual({ date: "2026-12-05", balanceCents: -1_500n });
    expect(points.at(-1)?.balanceCents).toBe(-1_500n);
  });

  test("returns only the available balance when nothing is open", () => {
    const points = projectBalance(700n, "2026-12-19", "2026-12-19", []);
    expect(points).toEqual([{ date: "2026-12-19", balanceCents: 700n }]);
    expect(lowestBalance([])).toBeNull();
  });
});
