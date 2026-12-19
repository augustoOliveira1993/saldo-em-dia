"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { MonthCashFlow } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useMonthCashFlow() {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "cash-flow", month],
    queryFn: () =>
      apiRequest<MonthCashFlow>("/v1/workspaces/" + workspaceId + "/months/" + month + "/cash-flow"),
    enabled: monthReady,
  });
}

export function useCloseMonth() {
  const { workspaceId, month } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (confirmPending: boolean) =>
      apiRequest<{ competence: string; status: "CLOSED"; realizedClosingBalance: string }>("/v1/workspaces/" + workspaceId + "/months/" + month + "/close", {
        method: "POST",
        body: { confirmPending },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export function useReopenMonth() {
  const { workspaceId, month } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      apiRequest<{ competence: string; status: "OPEN"; affectedMonths: string[] }>("/v1/workspaces/" + workspaceId + "/months/" + month + "/reopen", {
        method: "POST",
        body: { reason },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}
