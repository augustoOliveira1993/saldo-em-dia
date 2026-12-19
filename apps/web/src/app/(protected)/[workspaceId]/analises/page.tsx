"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import type { AnnualOverview } from "@saldo/contracts";
import {
  AnnualBalanceChart,
  AnnualCashflowChart,
} from "@/components/analytics/annual-overview-charts";
import { AnnualMonthOverview } from "@/components/analytics/annual-overview-details";
import { ExpenseIncreases } from "@/components/analytics/expense-increases";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnnualOverview } from "@/features/analytics/hooks";
import { cn, competenceEnd, competenceLabel, formatDate, formatMoney } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

export default function AnnualAnalysisPage() {
  const { month } = useWorkspaceContext();
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const year = selectedYear ?? Number(month.slice(0, 4));
  const overview = useAnnualOverview(year);
  const data = overview.data;

  return (
    <section>
      <PageHeader
        eyebrow="Relatório financeiro"
        title="Análises"
        description={`Como ${year} está indo, pela data em que o dinheiro entrou ou saiu.`}
        actions={
          <label className="flex items-center gap-2.5 text-sm font-medium">
            Ano
            <Select
              value={String(year)}
              onValueChange={(value) => setSelectedYear(Number(value))}
              disabled={overview.isPending}
            >
              <SelectTrigger aria-label="Ano do relatório" className="h-11 w-32">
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
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          Não foi possível carregar as análises deste ano.
          <Button variant="outline" size="sm" onClick={() => void overview.refetch()}>
            Tentar novamente
          </Button>
        </Alert>
      ) : data ? (
        <YearOverview key={data.year} data={data} selectedCompetence={month} />
      ) : (
        <div className="space-y-4">
          <span className="sr-only">Carregando análises</span>
          <div className="h-28 animate-pulse rounded-lg border bg-card" />
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="h-80 animate-pulse rounded-lg border bg-card" />
            <div className="h-80 animate-pulse rounded-lg border bg-card" />
          </div>
        </div>
      )}
    </section>
  );
}

function YearOverview({
  data,
  selectedCompetence,
}: {
  data: AnnualOverview;
  selectedCompetence: string;
}) {
  const competences = data.months.map(({ summary }) => summary.competence);
  const first = competences[0];
  const last = competences.at(-1);
  if (!first || !last) {
    return (
      <Card>
        <EmptyState
          title={`Sem lançamentos em ${data.year}`}
          description="Escolha outro ano para consultar o histórico deste espaço."
        />
      </Card>
    );
  }

  const { totals } = data;
  const items = [
    { label: "Resultado do ano", value: totals.netFlow, helper: "recebido menos pago" },
    { label: "Recebido no ano", value: totals.received, helper: "estornos descontados" },
    { label: "Pago no ano", value: totals.paid, helper: "estornos descontados" },
    {
      label: "Disponível",
      value: totals.availableBalance,
      helper: totals.asOf ? `em ${formatDate(totals.asOf)}` : "sem posição neste ano",
    },
    {
      label: "Previsto",
      value: totals.projectedBalance,
      helper: `em ${formatDate(competenceEnd(last))}`,
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <dl className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {items.map((item, index) => (
            <div key={item.label}>
              <dt className="text-sm text-muted-foreground">{item.label}</dt>
              <dd
                className={cn(
                  "whitespace-nowrap text-[22px] font-semibold leading-8 tracking-tight",
                  index === 0 &&
                    (totals.netFlow.startsWith("-") ? "text-destructive" : "text-primary"),
                )}
              >
                {item.value === null ? "—" : formatMoney(item.value)}
              </dd>
              <dd className="text-xs text-muted-foreground">{item.helper}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <AnnualCashflowChart months={data.months} />
        <AnnualBalanceChart months={data.months} />
      </div>
      {first.endsWith("-01") ? null : (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Os dados deste espaço começam em {competenceLabel(first)}. Os meses anteriores não
          aparecem como zero.
        </p>
      )}
      <ExpenseIncreases competences={competences} />
      <AnnualMonthOverview months={data.months} selectedCompetence={selectedCompetence} />
    </div>
  );
}
