"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { ConsolidatedSummary, MonthForecast, MonthFunding, MonthSummary } from "@saldo/contracts";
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

export function useMonthForecast() {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "forecast", month],
    queryFn: () =>
      apiRequest<MonthForecast>(
        "/v1/workspaces/" + workspaceId + "/months/" + month + "/forecast",
      ),
    enabled: monthReady,
  });
}

export function useMonthFunding() {
  const { workspaceId, month, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "funding", month],
    queryFn: () =>
      apiRequest<MonthFunding>("/v1/workspaces/" + workspaceId + "/months/" + month + "/funding"),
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
