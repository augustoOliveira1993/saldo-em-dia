"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import { useWorkspaceContext } from "@/providers/app-providers";

interface IncomeSource {
  id: string;
  name: string;
  amount: string;
  expectedDay: number;
  category: string;
  active: boolean;
}

interface ExpenseRule {
  id: string;
  name: string;
  amount: string;
  dueDay: number;
  category: string;
  active: boolean;
  fundingType: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE";
  fundingSourceId: string | null;
  fundingSourceName: string | null;
}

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
