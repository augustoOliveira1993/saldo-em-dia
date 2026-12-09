"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { MovementList } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useMovements() {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "movements", month],
    queryFn: () =>
      apiRequest<MovementList>(
        "/v1/workspaces/" + workspaceId + "/movements?month=" + encodeURIComponent(month),
      ),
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
