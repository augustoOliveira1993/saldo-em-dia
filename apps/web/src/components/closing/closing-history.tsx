"use client";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAnnualOverview } from "@/features/analytics/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import { competenceLabel, currentCompetence, formatMoney } from "@/lib/utils";

export function ClosingHistory() {
  const { month, setMonth } = useWorkspaceContext();
  const year = Number(month.slice(0, 4));
  const overview = useAnnualOverview(year);
  const months = (overview.data?.months ?? [])
    .map(({ summary }) => summary)
    .filter(({ competence }) => competence <= currentCompetence())
    .reverse();

  return (
    <Card className="overflow-hidden">
      <div className="border-b p-4">
        <h2 className="text-sm font-semibold">Meses de {year}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Saldo guardado em cada fechamento.</p>
      </div>
      {overview.isPending ? (
        <div className="m-4 h-24 animate-pulse rounded bg-muted" />
      ) : overview.isError ? (
        <p className="p-4 text-sm text-muted-foreground">Não foi possível carregar os meses.</p>
      ) : months.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Nenhum mês iniciado neste ano.</p>
      ) : (
        <ul aria-label={`Meses de ${year}`} className="divide-y">
          {months.map(({ competence, monthStatus, availableNow }) => (
            <li key={competence}>
              <button
                type="button"
                onClick={() => setMonth(competence)}
                aria-current={competence === month ? "true" : undefined}
                className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=true]:bg-accent"
              >
                <span className="flex-1 first-letter:uppercase">
                  {competenceLabel(competence).split(" ")[0]}
                </span>
                {monthStatus === "CLOSED" ? (
                  <span className="font-semibold">{formatMoney(availableNow)}</span>
                ) : null}
                <Badge variant={monthStatus === "CLOSED" ? "outline" : "success"}>
                  {monthStatus === "CLOSED" ? "Fechado" : "Aberto"}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
