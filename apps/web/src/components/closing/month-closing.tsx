"use client";

import { useEffect, useRef, useState } from "react";
import { ApiClientError } from "@saldo/api-client";
import { CloseMonthSteps } from "@/components/closing/close-month-steps";
import { ClosedMonth } from "@/components/closing/closed-month";
import { ClosingHistory } from "@/components/closing/closing-history";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useMonthSummary } from "@/features/dashboard/hooks";
import { useCloseMonth, useReopenMonth } from "@/features/history/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import { competenceLabel, formatMoney } from "@/lib/utils";

export function MonthClosing() {
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const summary = useMonthSummary();
  const closeMonth = useCloseMonth();
  const reopenMonth = useReopenMonth();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const role = session.data?.workspaces.find((workspace) => workspace.id === workspaceId)?.role;
  const label = competenceLabel(month);

  // O botão acionado some quando o mês muda de estado: leva o foco ao resultado.
  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);

  async function run(action: () => Promise<string>, fallback: string) {
    setError(null);
    setSuccess(null);
    try {
      setSuccess(await action());
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : fallback);
      void summary.refetch();
    }
  }

  function handleClose(confirmPending: boolean) {
    void run(async () => {
      const result = await closeMonth.mutateAsync(confirmPending);
      return `O mês de ${label} foi fechado com ${formatMoney(result.realizedClosingBalance)}.`;
    }, "Não foi possível fechar esta competência.");
  }

  function handleReopen(reason: string) {
    void run(async () => {
      const result = await reopenMonth.mutateAsync(reason);
      const later = result.affectedMonths.filter((item) => item !== month).map(competenceLabel);
      return later.length > 0
        ? `O mês de ${label} foi reaberto. Estes meses também precisam ser fechados de novo: ${later.join(", ")}.`
        : `O mês de ${label} foi reaberto. Feche de novo quando terminar os ajustes.`;
    }, "Não foi possível reabrir esta competência.");
  }

  return (
    <section>
      <PageHeader
        eyebrow="Planejar"
        title="Fechamento do mês"
        description={`Confira ${label} e guarde o saldo realizado para o mês seguinte.`}
      />
      <div ref={successRef} tabIndex={-1} className="focus:outline-none">
        {success ? <Alert className="mb-4">{success}</Alert> : null}
      </div>
      {error ? (
        <Alert variant="destructive" className="mb-4">
          {error}
        </Alert>
      ) : null}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {summary.data && session.data ? (
          summary.data.monthStatus === "CLOSED" ? (
            <ClosedMonth
              summary={summary.data}
              canManage={role === "OWNER"}
              pending={reopenMonth.isPending}
              onReopen={handleReopen}
            />
          ) : (
            <CloseMonthSteps
              summary={summary.data}
              canManage={role === "OWNER"}
              pending={closeMonth.isPending}
              onClose={handleClose}
            />
          )
        ) : summary.isError || session.isError ? (
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível carregar o resumo deste mês.
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void summary.refetch();
                void session.refetch();
              }}
            >
              Tentar novamente
            </Button>
          </Alert>
        ) : (
          <div role="status" aria-label="Carregando o fechamento" className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-40 animate-pulse rounded-lg border bg-card" />
            ))}
          </div>
        )}
        <ClosingHistory />
      </div>
    </section>
  );
}
