"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type {
  HistoricalImportRequest,
  HistoricalImportResult,
  Occurrence,
  OccurrenceKind,
  OccurrenceList,
} from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useOccurrences(kind?: OccurrenceKind, search = "") {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  const params = new URLSearchParams({ month });
  params.set("status", "all");
  if (kind) params.set("kind", kind);
  if (search.trim()) params.set("search", search.trim());
  return useQuery({
    queryKey: ["workspace", workspaceId, "occurrences", month, kind ?? "all", search.trim()],
    queryFn: () =>
      apiRequest<OccurrenceList>(
        "/v1/workspaces/" + workspaceId + "/occurrences?" + params.toString(),
      ),
    enabled: monthReady,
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
