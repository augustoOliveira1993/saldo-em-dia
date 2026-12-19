"use client";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useMonthFunding } from "@/features/dashboard/hooks";
import { cn, formatMoney } from "@/lib/utils";

const statusBadge = {
  PLANNED: { label: "A receber", variant: "default" },
  PARTIAL: { label: "Parcial", variant: "warning" },
  SETTLED: { label: "Recebido", variant: "success" },
  CANCELLED: { label: "Cancelado", variant: "outline" },
} as const;

/** Quanto sobra de cada salário depois das contas ligadas a ele. */
export function IncomeSourceCards() {
  const query = useMonthFunding();
  if (query.isPending) {
    return <div className="h-40 animate-pulse rounded-lg border bg-card" />;
  }
  if (query.isError) {
    return (
      <Alert variant="destructive">Não foi possível carregar o resumo por fonte de renda.</Alert>
    );
  }
  const sources = query.data.sources.filter((source) => source.income !== null);
  if (sources.length === 0) return null;

  return (
    <ul
      aria-label="Resumo por fonte de renda"
      className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]"
    >
      {sources.map(({ id, name, income, bills, remaining }) => {
        if (!income) return null;
        const status = statusBadge[income.status];
        return (
          <li key={id} className="min-w-0">
            <Card className="h-full p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 break-words text-base font-semibold">{name}</h2>
                <Badge variant={status.variant} className="shrink-0">
                  {status.label}
                </Badge>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <Line label="Previsto" value={income.expected} />
                {income.status === "PARTIAL" ? (
                  <Line label="Recebido" value={income.received} />
                ) : null}
                <Line label="Contas ligadas a esta fonte" value={bills.total} />
                <div className="flex justify-between gap-4 border-t pt-2.5">
                  <dt className="font-semibold">Sobra prevista</dt>
                  <dd
                    className={cn(
                      "whitespace-nowrap font-semibold",
                      remaining?.startsWith("-") && "text-destructive",
                    )}
                  >
                    {formatMoney(remaining)}
                  </dd>
                </div>
              </dl>
              {bills.incomplete > 0 ? (
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {bills.incomplete === 1
                    ? "1 conta sem valor definido está fora da sobra."
                    : `${bills.incomplete} contas sem valor definido estão fora da sobra.`}
                </p>
              ) : null}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-nowrap font-medium">{formatMoney(value)}</dd>
    </div>
  );
}
