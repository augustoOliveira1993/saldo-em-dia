"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { Movement } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export interface SettlementInput {
  amount: string;
  settledOn: string;
  method?: string;
  note?: string;
}

export function useSettleOccurrence(occurrenceId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SettlementInput) =>
      apiRequest<Movement>(
        "/v1/workspaces/" +
          workspaceId +
          "/occurrences/" +
          occurrenceId +
          "/settlements",
        {
          method: "POST",
          body: input,
          idempotencyKey: crypto.randomUUID(),
        },
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ["consolidated-summary"] }),
      ]),
  });
}

export function useReverseMovement(movementId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      apiRequest<Movement>(
        "/v1/workspaces/" + workspaceId + "/movements/" + movementId + "/reversals",
        {
          method: "POST",
          body: input,
          idempotencyKey: crypto.randomUUID(),
        },
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ["consolidated-summary"] }),
      ]),
  });
}

export function useWorkspaceMutations() {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return {
    invalidateWorkspace: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  };
}
