"use client";

import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  CircleHelp,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import type { AnnualOverview } from "@saldo/contracts";
import {
  AnnualBalanceChart,
  AnnualCashflowChart,
} from "@/components/analytics/annual-overview-charts";
import { AnnualMonthOverview } from "@/components/analytics/annual-overview-details";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnnualExpenseIncreases, useAnnualOverview } from "@/features/analytics/hooks";
import { competenceLabel, formatDate, formatMoney } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

type Increase = AnnualOverview["expenseIncreases"][number];

export default function AnnualAnalysisPage() {
  const { month } = useWorkspaceContext();
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [comparisonBaseState, setComparisonBaseState] = useState("");
  const [comparisonTargetState, setComparisonTargetState] = useState("");
  const year = selectedYear ?? Number(month.slice(0, 4));
  const overview = useAnnualOverview(year);
  const data = overview.data;
  const monthCompetences = data?.months.map(({ summary }) => summary.competence) ?? [];
  const defaultComparisonTarget = monthCompetences.at(-1) ?? "";
  const comparisonTarget = monthCompetences.includes(comparisonTargetState)
    ? comparisonTargetState
    : defaultComparisonTarget;
  const baseCompetences = monthCompetences.filter((competence) => competence < comparisonTarget);
  const defaultComparisonBase = baseCompetences.at(-1) ?? "";
  const comparisonBase = baseCompetences.includes(comparisonBaseState)
    ? comparisonBaseState
    : defaultComparisonBase;
  const comparison = useAnnualExpenseIncreases(comparisonBase || null, comparisonTarget || null);
  const latestCompetence = data?.months.at(-1)?.summary.competence;

  return (
    <section>
      <PageHeader
        eyebrow="Relatório financeiro"
        title="Análises"
        description="Compare o que entrou, o que saiu, o saldo e as contas recorrentes que aumentaram."
        actions={
          <label className="flex items-center gap-2 text-sm font-medium">
            Ano
            <Select
              value={String(year)}
              onValueChange={(value) => {
                setSelectedYear(Number(value));
                setComparisonBaseState("");
                setComparisonTargetState("");
              }}
              disabled={overview.isPending}
            >
              <SelectTrigger aria-label="Ano do relatório" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(data?.availableYears ?? [year]).map((availableYear) => (
                  <SelectItem key={availableYear} value={String(availableYear)}>
                    {availableYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        }
      />

      {overview.isError ? (
        <Alert
          variant="destructive"
          className="mb-5 flex flex-wrap items-center justify-between gap-3"
        >
          <span>Não foi possível carregar as análises deste ano.</span>
          <Button type="button" variant="outline" onClick={() => void overview.refetch()}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar novamente
          </Button>
        </Alert>
      ) : null}

      {overview.isPending ? (
        <div className="space-y-5" aria-label="Carregando análises">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="h-32 animate-pulse rounded-lg border bg-card" />
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="h-80 animate-pulse rounded-lg border bg-card" />
            <div className="h-80 animate-pulse rounded-lg border bg-card" />
          </div>
        </div>
      ) : data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Totais do ano">
            <SummaryCard
              label="Recebido no ano"
              value={data.totals.received}
              helper="Movimentações de entrada pela data efetiva, com estornos considerados."
              icon={ArrowDownLeft}
              tone="text-emerald-700 dark:text-emerald-400"
            />
            <SummaryCard
              label="Pago no ano"
              value={data.totals.paid}
              helper="Movimentações de saída pela data efetiva, com estornos considerados."
              icon={ArrowUpRight}
              tone="text-rose-700 dark:text-rose-400"
            />
            <SummaryCard
              label="Resultado líquido"
              value={data.totals.netFlow}
              helper="Recebido menos pago dentro do ano selecionado."
              icon={Activity}
              tone={
                data.totals.netFlow.startsWith("-")
                  ? "text-rose-700 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }
            />
            <SummaryCard
              label="Saldo disponível"
              value={data.totals.availableBalance}
              helper={
                data.totals.asOf
                  ? `Posição real em ${formatDate(data.totals.asOf)}.`
                  : "Não há uma posição de saldo para este período."
              }
              icon={Wallet}
              tone="text-primary"
            />
            <SummaryCard
              label="Saldo projetado"
              value={data.totals.projectedBalance}
              helper={
                latestCompetence
                  ? `Estimativa ao fim de ${competenceLabel(latestCompetence)}.`
                  : "Não há uma projeção para este período."
              }
              icon={CalendarCheck2}
              tone="text-amber-800 dark:text-amber-300"
            />
          </section>

          {data.months.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title={`Sem lançamentos em ${year}`}
                description="Este ano não possui competências disponíveis para o espaço financeiro selecionado. Escolha outro ano para consultar o histórico."
              />
            </div>
          ) : (
            <>
              <section className="mt-5 grid gap-4 xl:grid-cols-2" aria-label="Gráficos anuais">
                <AnnualCashflowChart months={data.months} />
                <AnnualBalanceChart months={data.months} />
              </section>

              {data.months[0]?.summary.competence.slice(5) !== "01" ? (
                <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                  <CircleHelp className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Os dados deste espaço começam em{" "}
                  {competenceLabel(data.months[0]?.summary.competence ?? `${year}-01`)}. Os meses
                  anteriores não foram preenchidos com zeros para não sugerir movimentações
                  inexistentes.
                </p>
              ) : null}

              <div className="mt-8 space-y-8">
                <AnnualMonthOverview months={data.months} selectedCompetence={month} />
                <ExpenseIncreaseTable
                  months={data.months}
                  increases={comparison.data ?? []}
                  baseCompetence={comparisonBase}
                  comparedCompetence={comparisonTarget}
                  onBaseCompetenceChange={setComparisonBaseState}
                  onComparedCompetenceChange={setComparisonTargetState}
                  isLoading={comparison.isPending}
                  isError={comparison.isError}
                  onRetry={() => void comparison.refetch()}
                />
              </div>
            </>
          )}
        </>
      ) : null}
    </section>
  );
}

function SummaryCard({
  label,
  value,
  helper,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | null;
  helper: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-md bg-accent ${tone}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className={`mt-3 text-2xl font-semibold tracking-tight ${tone}`}>{formatMoney(value)}</p>
      <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
        <CircleHelp className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        {helper}
      </p>
    </Card>
  );
}

function ExpenseIncreaseTable({
  months,
  increases,
  baseCompetence,
  comparedCompetence,
  onBaseCompetenceChange,
  onComparedCompetenceChange,
  isLoading,
  isError,
  onRetry,
}: {
  months: AnnualOverview["months"];
  increases: Increase[];
  baseCompetence: string;
  comparedCompetence: string;
  onBaseCompetenceChange: (competence: string) => void;
  onComparedCompetenceChange: (competence: string) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const hasMultipleMonths = months.length > 1;

  return (
    <section className="space-y-3" aria-labelledby="expense-increases-title">
      <div className="flex flex-col gap-4 rounded-md border bg-muted/20 p-4 lg:flex-row lg:items-end lg:justify-between">
        <h2 id="expense-increases-title" className="text-base font-semibold">
          Contas que aumentaram
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:w-[min(100%,32rem)]">
          <label className="grid gap-1.5 text-xs font-medium">
            Mês base
            <Select
              value={baseCompetence || undefined}
              onValueChange={onBaseCompetenceChange}
              disabled={!hasMultipleMonths}
            >
              <SelectTrigger
                aria-label="Mês base"
                aria-describedby="expense-comparison-help"
                className="w-full"
              >
                <SelectValue placeholder="Selecione o mês base" />
              </SelectTrigger>
              <SelectContent>
                {months.map(({ summary }) => (
                  <SelectItem
                    key={summary.competence}
                    value={summary.competence}
                    disabled={summary.competence >= comparedCompetence}
                  >
                    {competenceLabel(summary.competence)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="grid gap-1.5 text-xs font-medium">
            Comparar com
            <Select
              value={comparedCompetence || undefined}
              onValueChange={onComparedCompetenceChange}
              disabled={!hasMultipleMonths}
            >
              <SelectTrigger
                aria-label="Mês comparado"
                aria-describedby="expense-comparison-help"
                className="w-full"
              >
                <SelectValue placeholder="Selecione o mês comparado" />
              </SelectTrigger>
              <SelectContent>
                {months.map(({ summary }) => (
                  <SelectItem
                    key={summary.competence}
                    value={summary.competence}
                    disabled={summary.competence <= baseCompetence}
                  >
                    {competenceLabel(summary.competence)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
      </div>
      <p id="expense-comparison-help" className="text-sm text-muted-foreground">
        Escolha dois meses do ano. A comparação usa o valor previsto das contas recorrentes; contas
        avulsas e valores não definidos não podem ser comparados.
      </p>
      <Card className="overflow-hidden">
        {!hasMultipleMonths ? (
          <div className="p-5">
            <EmptyState
              title="Faltam meses para comparar"
              description="Este ano tem apenas uma competência disponível neste espaço financeiro."
            />
          </div>
        ) : isError ? (
          <Alert
            variant="destructive"
            className="m-4 flex flex-wrap items-center justify-between gap-3"
          >
            <span>Não foi possível comparar os valores dos meses selecionados.</span>
            <Button type="button" variant="outline" onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Tentar novamente
            </Button>
          </Alert>
        ) : isLoading ? (
          <p role="status" aria-live="polite" className="p-5 text-sm text-muted-foreground">
            Comparando os meses selecionados…
          </p>
        ) : increases.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Nenhum aumento encontrado entre estes meses"
              description="As contas recorrentes mantiveram ou reduziram o valor previsto, ou não tiveram valor definido nos dois meses."
            />
          </div>
        ) : (
          <TableWrap>
            <Table>
              <caption className="sr-only">Aumentos mensais de contas recorrentes</caption>
              <thead>
                <tr className="border-b">
                  <TableHead>Conta</TableHead>
                  <TableHead>Mês base</TableHead>
                  <TableHead>Valor base</TableHead>
                  <TableHead>Mês comparado</TableHead>
                  <TableHead>Valor comparado</TableHead>
                  <TableHead>Aumento</TableHead>
                  <TableHead>Variação</TableHead>
                </tr>
              </thead>
              <tbody>
                {increases.map((increase) => (
                  <tr
                    key={`${increase.expenseRuleId}:${increase.competence}`}
                    className="border-b last:border-0"
                  >
                    <TableCell>
                      <span className="block min-w-36 font-medium">{increase.description}</span>
                      {increase.category ? (
                        <span className="text-xs text-muted-foreground">{increase.category}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {competenceLabel(increase.previousCompetence)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatMoney(increase.previousAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {competenceLabel(increase.competence)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatMoney(increase.currentAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-semibold text-rose-700 dark:text-rose-400">
                      <span className="flex items-center gap-1.5">
                        <TrendingUp className="size-3.5" aria-hidden="true" />
                        {formatMoney(increase.increaseAmount)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="warning">
                        +
                        {increase.increasePercent.toLocaleString("pt-BR", {
                          maximumFractionDigits: 2,
                        })}
                        %
                      </Badge>
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>
    </section>
  );
}
