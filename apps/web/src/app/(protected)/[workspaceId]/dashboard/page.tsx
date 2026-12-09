"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  CircleHelp,
  Plus,
  Wallet,
} from "lucide-react";
import { useMonthSummary } from "@/features/dashboard/hooks";
import { useOccurrences } from "@/features/occurrences/hooks";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

const metrics = [
  {
    key: "availableNow",
    label: "Disponível agora",
    icon: Wallet,
    tone: "text-primary",
    help: "Saldo inicial somado às movimentações realizadas até hoje.",
  },
  {
    key: "toReceive",
    label: "A receber",
    icon: ArrowDownLeft,
    tone: "text-primary",
    help: "Valores previstos que ainda não foram recebidos.",
  },
  {
    key: "toPay",
    label: "A pagar",
    icon: ArrowUpRight,
    tone: "text-amber-700",
    help: "Contas previstas que ainda não foram pagas.",
  },
  {
    key: "projectedBalance",
    label: "Saldo projetado",
    icon: CalendarCheck2,
    tone: "text-foreground",
    help: "Disponível agora mais recebimentos e menos pagamentos pendentes.",
  },
] as const;

export default function DashboardPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const summary = useMonthSummary();
  const occurrences = useOccurrences();
  const outstanding = (occurrences.data?.items ?? [])
    .filter((item) => item.status === "PLANNED" || item.status === "PARTIAL")
    .slice(0, 6);

  return (
    <section>
      <PageHeader
        eyebrow="Resumo financeiro"
        title="Visão do mês"
        description="Uma leitura rápida do saldo, dos compromissos e do que ainda está previsto."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={workspaceHref(workspaceId, "consolidado", month)}>Ver soma dos espaços</Link>
            </Button>
            <Button asChild>
              <Link href={workspaceHref(workspaceId, "contas", month)}>
                <Plus className="size-4" aria-hidden="true" />
                Adicionar lançamento
              </Link>
            </Button>
          </div>
        }
      />
      {summary.isError ? (
        <Alert variant="destructive" className="mb-5">
          Não foi possível carregar o resumo financeiro. Tente novamente.
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const amount = summary.data?.[metric.key];
          return (
            <Card key={metric.key} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                <span className="flex size-8 items-center justify-center rounded-md bg-accent text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </div>
              {summary.isPending ? (
                <div className="mt-3 h-8 w-36 animate-pulse rounded bg-muted" />
              ) : (
                <p className={`mt-3 text-[26px] font-semibold tracking-tight ${metric.tone}`}>
                  {formatMoney(amount)}
                </p>
              )}
              <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
                <CircleHelp className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                {metric.help}
              </p>
            </Card>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b p-4 sm:px-5">
            <div>
              <h2 className="text-sm font-semibold">Próximos lançamentos</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Valores pendentes na competência selecionada.
              </p>
            </div>
            <Badge variant={summary.data?.monthStatus === "CLOSED" ? "outline" : "success"}>
              {summary.data?.monthStatus === "CLOSED" ? "Mês fechado" : "Mês aberto"}
            </Badge>
          </div>
          {occurrences.isPending ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-12 animate-pulse rounded bg-muted" />
              ))}
            </div>
          ) : occurrences.isError ? (
            <div className="p-5">
              <Alert variant="destructive">Não foi possível carregar os lançamentos.</Alert>
            </div>
          ) : outstanding.length === 0 ? (
            <EmptyState
              title="Tudo em dia por aqui"
              description="Não há lançamentos pendentes nesta competência."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href={workspaceHref(workspaceId, "recorrencias", month)}>Ver recorrências</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {outstanding.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-md ${item.kind === "INCOME" ? "bg-accent text-primary" : "bg-muted text-muted-foreground"}`}
                  >
                    {item.kind === "INCOME" ? (
                      <ArrowDownLeft className="size-4" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.description}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {item.kind === "INCOME" ? "Receber" : "Pagar"} ·{" "}
                      {formatDate(item.expectedDate)}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold">
                    {formatMoney(item.remainingAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t px-4 py-3 sm:px-5">
            <Link
              href={workspaceHref(workspaceId, "contas", month)}
              className="text-xs font-medium text-primary hover:underline"
            >
              Ver contas e receitas
            </Link>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold">Planejamento do mês</h2>
              <p className="mt-1 text-xs text-muted-foreground">Previsto para {month}</p>
            </div>
            <CalendarCheck2 className="size-4 text-primary" aria-hidden="true" />
          </div>
          {summary.isPending ? (
            <div className="mt-6 h-40 animate-pulse rounded bg-muted" />
          ) : summary.data ? (
            <div className="mt-6 space-y-4">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Receitas previstas</span>
                <span className="font-medium">{formatMoney(summary.data.budgetIncome)}</span>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Despesas previstas</span>
                <span className="font-medium">{formatMoney(summary.data.budgetExpenses)}</span>
              </div>
              <div className="h-px bg-border" />
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-medium">Resultado previsto</span>
                <span className="font-semibold text-primary">
                  {formatMoney(summary.data.budgetBalance)}
                </span>
              </div>
              <div className="rounded-md bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">
                {summary.data.openOccurrences} lançamento(s) em aberto. Os valores projetados não
                incluem movimentações bancárias automáticas.
              </div>
            </div>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">Resumo indisponível.</p>
          )}
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link href={workspaceHref(workspaceId, "configuracoes", month)}>Revisar fechamento mensal</Link>
          </Button>
        </Card>
      </div>
    </section>
  );
}
