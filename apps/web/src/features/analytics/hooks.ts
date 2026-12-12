"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";
import type { AnnualOverview } from "@saldo/contracts";
import { useWorkspaceContext } from "@/providers/app-providers";

export function useAnnualOverview(year: number) {
  const { workspaceId, monthReady } = useWorkspaceContext();
  return useQuery({
    queryKey: ["workspace", workspaceId, "annual-overview", year],
    queryFn: () =>
      apiRequest<AnnualOverview>("/v1/workspaces/" + workspaceId + "/annual-overview?year=" + year),
    enabled: monthReady && Number.isInteger(year),
    staleTime: 60_000,
  });
}
