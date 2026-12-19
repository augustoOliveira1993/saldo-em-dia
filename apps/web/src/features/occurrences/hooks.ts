"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type {
  HistoricalImportRequest,
  HistoricalImportResult,
  MonthLedger,
  MovementList,
  Occurrence,
  OccurrenceKind,
} from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useMonthLedger(kind: OccurrenceKind) {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "ledger", month, kind],
    queryFn: () =>
      apiRequest<MonthLedger>(
        "/v1/workspaces/" + workspaceId + "/months/" + month + "/ledger?kind=" + kind,
      ),
    enabled: monthReady,
  });
}

export function useOccurrenceMovements(occurrenceId: string) {
  const { workspaceId } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "occurrence-movements", occurrenceId],
    queryFn: () =>
      apiRequest<MovementList>(
        "/v1/workspaces/" + workspaceId + "/occurrences/" + occurrenceId + "/movements",
      ),
  });
}

export function useCreateOccurrence() {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      kind: OccurrenceKind;
      description: string;
      category?: string;
      amount: string;
      expectedDate: string;
      competence: string;
      fundingType?: "SHARED" | "INCOME_SOURCE";
      fundingSourceId?: string;
    }) =>
      apiRequest<Occurrence>("/v1/workspaces/" + workspaceId + "/occurrences", {
        method: "POST",
        body: input,
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ["consolidated-summary"] }),
      ]),
  });
}

export interface OccurrenceUpdateInput {
  version: number;
  description: string;
  category: string;
  amount: string;
  expectedDate: string;
  fundingType?: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE";
  fundingSourceId?: string;
}

export function useUpdateOccurrence(occurrenceId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OccurrenceUpdateInput) =>
      apiRequest<Occurrence>("/v1/workspaces/" + workspaceId + "/occurrences/" + occurrenceId, {
        method: "PATCH",
        body: input,
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export function useCancelOccurrence(occurrenceId: string) {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { version: number }) =>
      apiRequest<Occurrence>(
        "/v1/workspaces/" + workspaceId + "/occurrences/" + occurrenceId + "/cancellation",
        { method: "POST", body: input },
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}

export function useImportHistorical() {
  const { workspaceId } = useWorkspaceContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: HistoricalImportRequest) =>
      apiRequest<HistoricalImportResult>("/v1/workspaces/" + workspaceId + "/historical-imports", {
        method: "POST",
        body: input,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] }),
  });
}
