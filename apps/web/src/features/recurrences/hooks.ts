"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { ExpenseRule, IncomeSource, RecurrenceTotals } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useRules() {
  const { workspaceId, monthReady } = useWorkspaceContext();
  const [incomes, expenses] = ["/income-sources", "/expense-rules"] as const;
  return useQuery({
    queryKey: ["workspace", workspaceId, "rules"],
    queryFn: async () => {
      const [incomeResponse, expenseResponse] = await Promise.all([
        apiRequest<{ items: IncomeSource[] }>("/v1/workspaces/" + workspaceId + incomes),
        apiRequest<{ items: ExpenseRule[] }>("/v1/workspaces/" + workspaceId + expenses),
      ]);
      return { incomes: incomeResponse.items, expenses: expenseResponse.items };
    },
    enabled: monthReady,
  });
}

export function useRecurrenceTotals() {
  const { workspaceId, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "recurrence-totals"],
    queryFn: () =>
      apiRequest<RecurrenceTotals>("/v1/workspaces/" + workspaceId + "/recurrence-totals"),
    enabled: monthReady,
  });
}

export function useIncomeSources(enabled = true) {
  const { workspaceId, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "income-sources"],
    queryFn: async () => {
      const response = await apiRequest<{ items: IncomeSource[] }>(
        "/v1/workspaces/" + workspaceId + "/income-sources",
      );
      return response.items.filter((source) => source.active);
    },
    enabled: enabled && monthReady,
  });
}

export function useCreateIncomeSource() {
  const { workspaceId, month } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; amount: string; expectedDay: number; category: string }) =>
      apiRequest("/v1/workspaces/" + workspaceId + "/income-sources", {
        method: "POST",
        body: { ...input, competence: month },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export function useCreateExpenseRule() {
  const { workspaceId, month } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      category: string;
      amount: string;
      dueDay: number;
      fundingType?: "SHARED" | "INCOME_SOURCE";
      fundingSourceId?: string;
    }) =>
      apiRequest("/v1/workspaces/" + workspaceId + "/expense-rules", {
        method: "POST",
        body: { ...input, competence: month },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export interface IncomeSourceUpdateInput {
  version: number;
  effectiveFrom: string;
  name?: string;
  amount?: string;
  expectedDay?: number;
  category?: string;
  active?: boolean;
}

export interface ExpenseRuleUpdateInput {
  version: number;
  effectiveFrom: string;
  name?: string;
  category?: string;
  amount?: string;
  dueDay?: number;
  fundingType?: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE";
  fundingSourceId?: string;
  active?: boolean;
}

export function useUpdateIncomeSource(sourceId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: IncomeSourceUpdateInput) =>
      apiRequest<IncomeSource>("/v1/workspaces/" + workspaceId + "/income-sources/" + sourceId, {
        method: "PATCH",
        body: input,
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export function useUpdateExpenseRule(ruleId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ExpenseRuleUpdateInput) =>
      apiRequest<ExpenseRule>("/v1/workspaces/" + workspaceId + "/expense-rules/" + ruleId, {
        method: "PATCH",
        body: input,
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}
