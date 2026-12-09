"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { apiRequest } from "@saldo/api-client";
import { currentCompetence } from "@/lib/utils";
import { QueryProvider } from "@/providers/query-provider";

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
      <WorkspaceState workspaceId={workspaceId}>{children}</WorkspaceState>
    </QueryProvider>
  );
}

function WorkspaceState({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const month = searchParams.get("month") ?? currentCompetence();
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
    queryFn: () =>
      apiRequest<{ created: number }>("/v1/workspaces/" + workspaceId + "/months/" + month + "/generate", {
        method: "POST",
      }),
    staleTime: Number.POSITIVE_INFINITY,
  });

  const value = useMemo<WorkspaceValue>(
    () => ({
      workspaceId,
      month,
      setMonth,
      monthReady: generation.isSuccess,
      monthError: generation.error instanceof Error ? generation.error : null,
    }),
    [generation.error, generation.isSuccess, month, setMonth, workspaceId],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspaceContext(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspaceContext precisa estar dentro de AppProviders.");
  return value;
}
