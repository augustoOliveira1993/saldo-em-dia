"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { MonthLedger, OccurrenceKind } from "@saldo/contracts";
import { CreateOccurrenceDialog } from "@/components/finance/create-occurrence-dialog";
import { IncomeSourceCards } from "@/components/finance/income-source-cards";
import { OccurrenceLedger } from "@/components/finance/occurrence-ledger";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMonthLedger } from "@/features/occurrences/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { competenceLabel, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

const alertLinkClass = "font-semibold underline underline-offset-4";

export function OccurrenceListPage({ kind }: { kind: OccurrenceKind }) {
  const [open, setOpen] = useState(false);
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const query = useMonthLedger(kind);
  const ledger = query.data;
  const isIncome = kind === "INCOME";
  const role = session.data?.workspaces.find((workspace) => workspace.id === workspaceId)?.role;
  const isClosed = ledger?.monthStatus === "CLOSED";
  const canWrite = (role === "OWNER" || role === "EDITOR") && !isClosed;
  const monthName = competenceLabel(month);

  return (
    <section>
      <PageHeader
        eyebrow={isIncome ? "Entradas previstas" : "Compromissos do mês"}
        title={isIncome ? "Receitas" : "Contas"}
        description={
          isIncome
            ? `O que entra em ${monthName} e o que já foi recebido.`
            : `O que vence em ${monthName}, na ordem em que precisa da sua atenção.`
        }
        actions={
          canWrite ? (
            <Button type="button" size="lg" onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {isIncome ? "Nova receita" : "Nova conta"}
            </Button>
          ) : null
        }
      />
      <div className="space-y-4">
        {role === "VIEWER" ? (
          <Alert>
            <strong>Somente leitura.</strong> Seu perfil pode consultar este espaço, mas não
            registrar nem alterar lançamentos.
          </Alert>
        ) : null}
        {isClosed ? (
          <Alert>
            <strong>Mês fechado.</strong> Os lançamentos ficam protegidos contra alteração.{" "}
            <Link href={workspaceHref(workspaceId, "fechamento", month)} className={alertLinkClass}>
              Ver fechamento do mês
            </Link>
          </Alert>
        ) : null}
        {query.isError ? (
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível carregar os lançamentos.
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Tentar novamente
            </Button>
          </Alert>
        ) : null}
        {ledger ? (
          <>
            <LedgerTotals ledger={ledger} />
            {ledger.earlierOverdue.count > 0 ? (
              <Alert variant="destructive">
                {ledger.earlierOverdue.count === 1
                  ? "Há 1 lançamento atrasado de meses anteriores, no valor de "
                  : `Há ${ledger.earlierOverdue.count} lançamentos atrasados de meses anteriores, no total de `}
                <strong>{formatMoney(ledger.earlierOverdue.total)}</strong>.{" "}
                <Link
                  href={workspaceHref(workspaceId, "dashboard", month)}
                  className={alertLinkClass}
                >
                  Ver na Visão do mês
                </Link>
              </Alert>
            ) : null}
            {isIncome ? <IncomeSourceCards /> : null}
            <OccurrenceLedger key={`${workspaceId}-${month}`} ledger={ledger} canWrite={canWrite} />
          </>
        ) : query.isPending ? (
          <div className="space-y-4">
            <span className="sr-only">Carregando lançamentos</span>
            <div className="h-28 animate-pulse rounded-lg border bg-card" />
            <div className="h-96 animate-pulse rounded-lg border bg-card" />
          </div>
        ) : null}
      </div>
      <CreateOccurrenceDialog kind={kind} open={open} onOpenChange={setOpen} />
    </section>
  );
}

function LedgerTotals({ ledger }: { ledger: MonthLedger }) {
  const isIncome = ledger.kind === "INCOME";
  const { expected, settled, open } = ledger.totals;
  const overdue = ledger.groups.find((group) => group.urgency === "OVERDUE");
  // Só para a largura da barra; os valores exibidos vêm prontos da API.
  const progress = Number(expected) > 0 ? (Number(settled) / Number(expected)) * 100 : 0;

  return (
    <Card className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:gap-10 sm:p-5">
      <div className="sm:min-w-52">
        <p className="text-sm text-muted-foreground">{isIncome ? "A receber" : "A pagar"}</p>
        <p className="text-3xl font-semibold tracking-tight">{formatMoney(open)}</p>
        {overdue?.total ? (
          <p className="mt-0.5 text-sm font-semibold text-destructive">
            {formatMoney(overdue.total)} em atraso
          </p>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="flex flex-wrap justify-between gap-x-4 text-sm">
          <span>
            <strong>{formatMoney(settled)}</strong> {isIncome ? "recebidos" : "pagos"}
          </span>
          <span className="text-muted-foreground">de {formatMoney(expected)} previstos</span>
        </p>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </Card>
  );
}
