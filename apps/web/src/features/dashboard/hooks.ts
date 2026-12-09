"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { ConsolidatedSummary, MonthSummary } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useMonthSummary() {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "summary", month],
    queryFn: () =>
      apiRequest<MonthSummary>(
        "/v1/workspaces/" + workspaceId + "/months/" + month + "/summary",
      ),
    enabled: monthReady,
  });
}

export function useConsolidatedSummary() {
  const { month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["consolidated-summary", month],
    queryFn: () => apiRequest<ConsolidatedSummary>("/v1/consolidated/months/" + month + "/summary"),
    enabled: monthReady,
  });
}
