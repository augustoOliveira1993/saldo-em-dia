"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { MonthCashFlow, MonthForecast } from "@saldo/contracts";
import {
  BalanceStepChart,
  shortDate,
  type BalanceStep,
} from "@/components/charts/balance-step-chart";
import { ChartLegend } from "@/components/charts/chart-legend";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { useMonthForecast } from "@/features/dashboard/hooks";
import { useMonthCashFlow } from "@/features/history/hooks";
import { movementType, movementTypeLabel, withSign } from "@/lib/finance/movement-label";
import {
  cn,
  competenceEnd,
  competenceLabel,
  currentCompetence,
  formatDate,
  formatMoney,
} from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

interface DayEntry {
  id: string;
  description: string;
  detail: string;
  late: boolean;
  /** Nulo quando o valor ainda não foi definido. */
  signedAmount: string | null;
  isIncome: boolean;
}

interface Day {
  date: string;
  balance: string | null;
  entries: DayEntry[];
}

function realizedDays(cashFlow: MonthCashFlow): Day[] {
  return cashFlow.days
    .map((day) => ({
      date: day.date,
      balance: day.balance,
      entries: day.movements
        .map((movement) => ({
          id: movement.id,
          description: movement.description,
          detail: [
            movementTypeLabel[movementType(movement)],
            movement.method,
            movement.reason ?? movement.note,
          ]
            .filter(Boolean)
            .join(" · "),
          late: false,
          signedAmount: movement.signedAmount,
          isIncome: !movement.signedAmount.startsWith("-"),
        }))
        .reverse(),
    }))
    .reverse();
}

/** O que já venceu entra no primeiro dia possível, como na previsão calculada pela API. */
function plannedDays({ today, competence, items, balance }: MonthForecast): Day[] {
  const isPast = competence < today.slice(0, 7);
  const firstDay = `${competence}-01`;
  const earliest = isPast ? "" : today > firstDay ? today : firstDay;
  const days = new Map<string, DayEntry[]>();
  for (const item of items) {
    const date = item.expectedDate < earliest ? earliest : item.expectedDate;
    const isIncome = item.kind === "INCOME";
    const entry: DayEntry = {
      id: item.id,
      description: item.description,
      detail: item.overdue
        ? `Em atraso desde ${shortDate(item.expectedDate)}`
        : isIncome
          ? "Receita prevista"
          : "Conta prevista",
      late: item.overdue,
      signedAmount:
        item.remainingAmount === null
          ? null
          : isIncome
            ? item.remainingAmount
            : `-${item.remainingAmount}`,
      isIncome,
    };
    days.set(date, [...(days.get(date) ?? []), entry]);
  }
  return [...days]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, entries]) => ({
      date,
      // O primeiro ponto é o disponível de hoje, antes de qualquer previsão.
      balance: balance.slice(1).find((point) => point.date === date)?.balance ?? null,
      entries,
    }));
}

export default function CashFlowPage() {
  const { month } = useWorkspaceContext();
  const cashFlow = useMonthCashFlow();
  const forecast = useMonthForecast();
  const [chosenTab, setTab] = useState<"REALIZED" | "PLANNED" | null>(null);
  const tab = chosenTab ?? (month > currentCompetence() ? "PLANNED" : "REALIZED");
  const isError = cashFlow.isError || forecast.isError;

  return (
    <section>
      <PageHeader
        eyebrow="Saldo dia a dia"
        title="Fluxo de caixa"
        description="Como cada entrada e saída muda o saldo, dia a dia."
      />
      {isError ? (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          Não foi possível carregar o fluxo de caixa.
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void cashFlow.refetch();
              void forecast.refetch();
            }}
          >
            Tentar novamente
          </Button>
        </Alert>
      ) : cashFlow.data && forecast.data ? (
        <div className="space-y-4">
          <BalanceCard cashFlow={cashFlow.data} forecast={forecast.data} />
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-5">
              <h2 className="text-base font-semibold">Dia a dia</h2>
              <FilterTabs
                label="Período"
                options={[
                  { value: "REALIZED", label: "Já realizado" },
                  { value: "PLANNED", label: "Ainda previsto" },
                ]}
                value={tab}
                onValueChange={setTab}
              />
            </div>
            {tab === "REALIZED" ? (
              <DayList
                label="Movimentações por dia"
                days={realizedDays(cashFlow.data)}
                empty={{
                  title: "Nada movimentado neste mês",
                  description: "Pagamentos e recebimentos aparecem aqui no dia em que aconteceram.",
                }}
              />
            ) : (
              <DayList
                label="Previsões por dia"
                days={plannedDays(forecast.data)}
                empty={{
                  title: "Nada em aberto neste mês",
                  description: "Todas as contas e receitas previstas já foram resolvidas.",
                }}
              />
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <span className="sr-only">Carregando fluxo de caixa</span>
          <div className="h-80 animate-pulse rounded-lg border bg-card" />
          <div className="h-96 animate-pulse rounded-lg border bg-card" />
        </div>
      )}
    </section>
  );
}

function BalanceCard({ cashFlow, forecast }: { cashFlow: MonthCashFlow; forecast: MonthForecast }) {
  const { competence } = cashFlow;
  const isCurrent = competence === forecast.today.slice(0, 7);
  const isFuture = competence > forecast.today.slice(0, 7);
  const firstDay = `${competence}-01`;
  const endDate = competenceEnd(competence);
  const realized: BalanceStep[] = isFuture
    ? []
    : [{ date: firstDay, balance: cashFlow.openingBalance }, ...cashFlow.days];
  // Em mês futuro a projeção parte da véspera; no gráfico, do primeiro dia do mês.
  const projected = forecast.balance.map((point) =>
    point.date < firstDay ? { ...point, date: firstDay } : point,
  );
  const finalBalance = projected.at(-1)?.balance ?? cashFlow.closingBalance;
  const label = [
    `Saldo diário de ${competenceLabel(competence)}: começa em ${formatMoney(cashFlow.openingBalance)}`,
    isCurrent ? `está em ${formatMoney(cashFlow.closingBalance)} hoje` : null,
    `${projected.length > 0 ? "deve terminar" : "termina"} em ${formatMoney(finalBalance)}.`,
  ]
    .filter(Boolean)
    .join(", ");
  const totals = [
    { label: "Saldo inicial", value: formatMoney(cashFlow.openingBalance) },
    { label: "Recebido", value: formatMoney(cashFlow.received) },
    { label: "Pago", value: formatMoney(cashFlow.paid) },
    isFuture
      ? { label: "Previsto no fim", value: formatMoney(finalBalance) }
      : {
          label: isCurrent ? "Disponível agora" : "Saldo no fim do mês",
          value: formatMoney(cashFlow.closingBalance),
        },
  ];
  const chart = { realized, projected, endDate, today: forecast.today, label };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:px-5">
        <div>
          <h2 className="text-base font-semibold">Saldo em {competenceLabel(competence)}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {projected.length === 0
              ? "Dinheiro confirmado ao fim de cada dia."
              : isFuture
                ? "Ainda é só previsão, a partir do que está em aberto."
                : "A linha cheia é dinheiro confirmado. A tracejada é previsão."}
          </p>
        </div>
        {realized.length > 0 && projected.length > 0 ? (
          <ChartLegend
            items={[
              { label: "Realizado", className: "text-primary", shape: "line" },
              { label: "Previsto", className: "text-primary", shape: "dashed" },
            ]}
          />
        ) : null}
      </div>
      <BalanceStepChart {...chart} className="mx-3 mb-3 sm:hidden" />
      <BalanceStepChart {...chart} width={960} height={260} className="mx-4 mb-4 hidden sm:block" />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t p-4 sm:px-5 lg:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label}>
            <dt className="text-sm text-muted-foreground">{total.label}</dt>
            <dd className="text-lg font-semibold tracking-tight">{total.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function DayList({
  label,
  days,
  empty,
}: {
  label: string;
  days: Day[];
  empty: { title: string; description: string };
}) {
  if (days.length === 0) return <EmptyState {...empty} />;
  return (
    <ol aria-label={label} className="divide-y">
      {days.map((day) => (
        <li key={day.date} className="gap-5 px-4 py-3.5 sm:flex sm:px-5">
          <div className="flex items-baseline justify-between gap-3 sm:block sm:w-40 sm:shrink-0 sm:pt-2">
            <h3 className="text-sm font-semibold">{formatDate(day.date).slice(0, 5)}</h3>
            {day.balance ? (
              <p className="text-xs leading-5 text-muted-foreground">
                Saldo {formatMoney(day.balance)}
              </p>
            ) : null}
          </div>
          <ul className="min-w-0 flex-1">
            {day.entries.map((entry) => (
              <DayRow key={entry.id} entry={entry} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function DayRow({ entry }: { entry: DayEntry }) {
  const Icon = entry.isIncome ? ArrowDownLeft : ArrowUpRight;
  return (
    <li className="flex min-h-12 items-center gap-3 py-1">
      <Icon
        className={cn("size-4 shrink-0", entry.isIncome ? "text-primary" : "text-muted-foreground")}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium">{entry.description}</span>
        <span
          className={cn(
            "block break-words text-xs leading-5",
            entry.late ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {entry.detail}
        </span>
      </span>
      <span
        className={cn("whitespace-nowrap text-sm font-semibold", entry.isIncome && "text-primary")}
      >
        {entry.signedAmount === null ? "A definir" : withSign(formatMoney(entry.signedAmount))}
      </span>
    </li>
  );
}
