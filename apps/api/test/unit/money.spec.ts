import { describe, expect, test } from "@jest/globals";
import {
  addMonths,
  centsToMoney,
  dateOnlyToUtc,
  dayForCompetence,
  monthEnd,
  parseMoneyToCents,
  validateCompetence,
} from "../../src/modules/finance/domain/money.js";

describe("money domain", () => {
  test("parses decimal strings to exact integer cents", () => {
    expect(parseMoneyToCents("1234,50")).toBe(123_450n);
    expect(parseMoneyToCents("0.01")).toBe(1n);
    expect(centsToMoney(-123_450n)).toBe("-1234.50");
  });

  test("rejects grouping separators, excess precision and negative expense inputs", () => {
    expect(() => parseMoneyToCents("1.234,50")).toThrow();
    expect(() => parseMoneyToCents("1.999")).toThrow();
    expect(() => parseMoneyToCents("-2.00")).toThrow();
  });

  test("validates real dates and competences and clamps recurrence days", () => {
    expect(() => dateOnlyToUtc("2026-02-30")).toThrow();
    expect(() => validateCompetence("2026-13")).toThrow();
    expect(dayForCompetence("2028-02", 31)).toBe("2028-02-29");
    expect(monthEnd("2026-12").toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });
});
