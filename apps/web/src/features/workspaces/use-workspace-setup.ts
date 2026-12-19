"use client";

import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@saldo/api-client";

export interface SetupRule {
  key: string;
  kind: "INCOME" | "EXPENSE";
  name: string;
  amount: string;
  day: number;
}

export interface WorkspaceSetup {
  name: string;
  openingBalance: string;
  competence: string;
  rules: SetupRule[];
}

/**
 * Cria o espaço e depois cada recorrência. Se algo falhar no meio, uma nova tentativa continua de
 * onde parou, sem repetir o que a API já confirmou.
 */
export function useWorkspaceSetup() {
  const workspaceId = useRef<string | null>(null);
  const createdRules = useRef(new Set<string>());

  const mutation = useMutation({
    mutationFn: async ({ name, openingBalance, competence, rules }: WorkspaceSetup) => {
      if (!workspaceId.current) {
        const workspace = await apiRequest<{ id: string }>("/v1/workspaces", {
          method: "POST",
          body: { name, openingBalance, startDate: `${competence}-01` },
        });
        workspaceId.current = workspace.id;
      }
      const path = `/v1/workspaces/${workspaceId.current}`;
      for (const rule of rules) {
        if (createdRules.current.has(rule.key)) continue;
        const common = { name: rule.name, amount: rule.amount, competence };
        if (rule.kind === "INCOME") {
          await apiRequest(`${path}/income-sources`, {
            method: "POST",
            body: { ...common, expectedDay: rule.day },
          });
        } else {
          await apiRequest(`${path}/expense-rules`, {
            method: "POST",
            body: { ...common, dueDay: rule.day, category: "Geral", fundingType: "SHARED" },
          });
        }
        createdRules.current.add(rule.key);
      }
      return workspaceId.current;
    },
  });

  return {
    run: mutation.mutateAsync,
    isPending: mutation.isPending,
    /** O espaço criado por uma tentativa que falhou depois dele. */
    partialWorkspaceId: () => workspaceId.current,
  };
}
