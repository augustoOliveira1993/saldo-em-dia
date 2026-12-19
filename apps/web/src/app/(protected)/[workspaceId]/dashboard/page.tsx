"use client";

import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import type { MonthSummary } from "@saldo/contracts";
import { BalanceEquation } from "@/components/dashboard/balance-equation";
import { BalanceForecastCard } from "@/components/dashboard/balance-forecast-card";
import { FundingCard } from "@/components/dashboard/funding-card";
import { MonthAgenda } from "@/components/dashboard/month-agenda";
import { PageHeader } from "@/components/layout/page-header";
import { QuickEntry } from "@/components/layout/quick-entry";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMonthForecast, useMonthFunding, useMonthSummary } from "@/features/dashboard/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import { competenceLabel, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

export default function DashboardPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const summary = useMonthSummary();
  const forecast = useMonthForecast();
  const funding = useMonthFunding();
  const workspace = session.data?.workspaces.find((item) => item.id === workspaceId);
  const canWrite =
    workspace !== undefined &&
    workspace.role !== "VIEWER" &&
    summary.data !== undefined &&
    summary.data.monthStatus === "OPEN";

  return (
    <section>
      <PageHeader
        eyebrow="Resumo financeiro"
        title="Visão do mês"
        description={`Quanto há, o que falta e o que fazer primeiro em ${competenceLabel(month)}.`}
        actions={
          canWrite ? (
            <div className="hidden lg:block">
              <QuickEntry workspaceName={workspace.name} variant="button" />
            </div>
          ) : null
        }
      />
      {summary.isError || forecast.isError || funding.isError ? (
        <Alert
          variant="destructive"
          className="mb-4 flex flex-wrap items-center justify-between gap-3"
        >
          Não foi possível carregar todos os dados deste mês.
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (summary.isError) void summary.refetch();
              if (forecast.isError) void forecast.refetch();
              if (funding.isError) void funding.refetch();
            }}
          >
            Tentar novamente
          </Button>
        </Alert>
      ) : null}
      {summary.data ? (
        <BalanceEquation summary={summary.data} />
      ) : summary.isPending ? (
        <div className="h-52 animate-pulse rounded-lg bg-muted" />
      ) : null}
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {forecast.data ? (
          <MonthAgenda forecast={forecast.data} canSettle={canWrite} />
        ) : forecast.isPending ? (
          <div className="h-96 animate-pulse rounded-lg border bg-card" />
        ) : null}
        <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          {forecast.data ? <BalanceForecastCard forecast={forecast.data} /> : null}
          {funding.data ? <FundingCard funding={funding.data} /> : null}
          {summary.data ? <MonthPlan summary={summary.data} /> : null}
        </div>
      </div>
    </section>
  );
}

function MonthPlan({ summary }: { summary: MonthSummary }) {
  const isClosed = summary.monthStatus === "CLOSED";
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Orçamento do mês</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Só o que pertence a este mês, sem o saldo inicial.
          </p>
        </div>
        <Badge variant={isClosed ? "outline" : "success"} className="shrink-0">
          {isClosed ? "Mês fechado" : "Mês aberto"}
        </Badge>
      </div>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Receitas previstas</dt>
          <dd className="font-medium">{formatMoney(summary.budgetIncome)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Contas previstas</dt>
          <dd className="font-medium">{formatMoney(summary.budgetExpenses)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t pt-3">
          <dt className="font-semibold">Resultado previsto</dt>
          <dd className="text-base font-semibold">{formatMoney(summary.budgetBalance)}</dd>
        </div>
      </dl>
      <Button asChild variant="outline" size="lg" className="mt-4 w-full">
        <Link href={workspaceHref(summary.workspaceId, "fechamento", summary.competence)}>
          <LockKeyhole className="size-4" aria-hidden="true" />
          {isClosed ? "Ver fechamento do mês" : "Conferir e fechar o mês"}
        </Link>
      </Button>
    </Card>
  );
}
