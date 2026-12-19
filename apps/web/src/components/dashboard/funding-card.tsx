import Link from "next/link";
import type { MonthFunding } from "@saldo/contracts";
import { Card } from "@/components/ui/card";
import { cn, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

type Source = MonthFunding["sources"][number];

export function FundingCard({ funding }: { funding: MonthFunding }) {
  const { shared, unspecified } = funding;
  const sources = funding.sources.filter((source) => source.bills.count > 0);
  const buckets = [...sources.map((source) => source.bills), shared, unspecified];
  const incomplete = buckets.reduce((sum, bills) => sum + bills.incomplete, 0);
  if (buckets.every((bills) => bills.count === 0)) return null;

  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-base font-semibold">De onde sai cada conta</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Contas previstas do mês, por origem do dinheiro.
      </p>
      <ul aria-label="Contas por origem" className="mt-4 space-y-4 text-sm">
        {sources.map((source) => (
          <SourceRow key={source.id} source={source} />
        ))}
        {shared.count > 0 ? (
          <li className="flex justify-between gap-4">
            <span className="font-semibold">Saldo compartilhado</span>
            <span className="whitespace-nowrap">{formatMoney(shared.total)}</span>
          </li>
        ) : null}
        {unspecified.count > 0 ? (
          <li className="flex justify-between gap-4">
            <span className="font-semibold">Sem origem definida</span>
            <span className="whitespace-nowrap">{formatMoney(unspecified.total)}</span>
          </li>
        ) : null}
      </ul>
      {incomplete > 0 ? (
        <p className="mt-4 border-t pt-3 text-sm leading-6 text-muted-foreground">
          {incomplete === 1
            ? "1 conta sem valor definido está fora desta soma. "
            : `${incomplete} contas sem valor definido estão fora desta soma. `}
          <Link
            href={workspaceHref(funding.workspaceId, "contas", funding.competence)}
            className="font-medium text-primary underline underline-offset-4"
          >
            Ver contas
          </Link>
        </p>
      ) : null}
    </Card>
  );
}

function SourceRow({ source }: { source: Source }) {
  const { income, bills, remaining } = source;
  const exceeds = remaining?.startsWith("-") ?? false;
  // Só para a largura da barra; os valores exibidos vêm prontos da API.
  const share = income
    ? Math.min((Number(bills.total) / (Number(income.expected) || 1)) * 100, 100)
    : 0;

  return (
    <li>
      <div className="flex flex-wrap justify-between gap-x-4">
        <span className="min-w-0 break-words font-semibold">{source.name}</span>
        <span>
          {formatMoney(bills.total)}
          {income ? (
            <span className="text-muted-foreground"> de {formatMoney(income.expected)}</span>
          ) : null}
        </span>
      </div>
      {income ? (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className={cn("h-full rounded-full", exceeds ? "bg-destructive" : "bg-primary")}
            style={{ width: `${share}%` }}
          />
        </div>
      ) : (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Sem receita ligada a esta fonte neste mês.
        </p>
      )}
      {exceeds && remaining ? (
        <p className="mt-1.5 text-xs font-medium text-destructive">
          As contas passam {formatMoney(remaining.slice(1))} da receita.
        </p>
      ) : null}
    </li>
  );
}
