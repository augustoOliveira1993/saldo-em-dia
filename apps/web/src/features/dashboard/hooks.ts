"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { MonthSummary } from "@saldo/contracts";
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
