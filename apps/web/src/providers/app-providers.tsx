"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { ApiClientError, apiRequest } from "@saldo/api-client";
import type { MonthSummary } from "@saldo/contracts";
import { currentCompetence } from "@/lib/utils";
import { QueryProvider } from "@/providers/query-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

interface WorkspaceValue {
  workspaceId: string;
  month: string;
  setMonth: (month: string) => void;
  monthReady: boolean;
  monthError: Error | null;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function AppProviders({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  return (
    <QueryProvider>
      <TooltipProvider>
        <WorkspaceState workspaceId={workspaceId}>{children}</WorkspaceState>
      </TooltipProvider>
    </QueryProvider>
  );
}

/**
 * Gera as recorrências do mês. Mês fechado e perfil sem escrita não geram nada,
 * mas continuam consultáveis: a recusa da API não pode bloquear a leitura.
 */
async function prepareOccurrences(
  workspaceId: string,
  month: string,
): Promise<{ created: number }> {
  const monthPath = "/v1/workspaces/" + workspaceId + "/months/" + month;
  try {
    return await apiRequest<{ created: number }>(monthPath + "/generate", { method: "POST" });
  } catch (error) {
    if (!(error instanceof ApiClientError)) throw error;
    if (error.status === 403) return { created: 0 };
    if (error.status === 409) {
      const summary = await apiRequest<MonthSummary>(monthPath + "/summary");
      if (summary.monthStatus === "CLOSED") return { created: 0 };
    }
    throw error;
  }
}

function WorkspaceState({ workspaceId, children }: { workspaceId: string; children: ReactNode }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const month = searchParams.get("month") ?? currentCompetence();
  const prepareMonth = pathname !== `/${workspaceId}/consolidado`;
  const setMonth = useCallback(
    (nextMonth: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("month", nextMonth);
      router.replace(pathname + "?" + params.toString(), { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const generation = useQuery({
    queryKey: ["workspace", workspaceId, "month-generation", month],
    queryFn: () => prepareOccurrences(workspaceId, month),
    enabled: prepareMonth,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const value = useMemo<WorkspaceValue>(
    () => ({
      workspaceId,
      month,
      setMonth,
      monthReady: !prepareMonth || generation.isSuccess,
      monthError: prepareMonth && generation.error instanceof Error ? generation.error : null,
    }),
    [generation.error, generation.isSuccess, month, prepareMonth, setMonth, workspaceId],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspaceContext(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspaceContext precisa estar dentro de AppProviders.");
  return value;
}
