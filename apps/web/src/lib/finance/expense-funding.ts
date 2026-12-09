import type { ExpenseFundingType } from "@saldo/contracts";

export function expenseFundingLabel(
  fundingType: ExpenseFundingType | null,
  fundingSourceName: string | null,
): string {
  if (fundingType === "SHARED") return "Saldo compartilhado";
  if (fundingType === "INCOME_SOURCE") return fundingSourceName ?? "Fonte de renda";
  return "Origem não informada";
}
