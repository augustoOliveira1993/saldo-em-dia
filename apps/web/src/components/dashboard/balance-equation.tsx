import { ChevronDown } from "lucide-react";
import type { MonthSummary } from "@saldo/contracts";
import { currentCompetence, formatDate, formatMoney } from "@/lib/utils";

function dayAndMonth(date: string): string {
  return formatDate(date).slice(0, 5);
}

function lastDayOf(competence: string): string {
  const [year, month] = competence.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, month ?? 0, 0)).toISOString().slice(0, 10);
}

export function BalanceEquation({ summary }: { summary: MonthSummary }) {
  const isCurrent = summary.competence === currentCompetence();
  const asOf = dayAndMonth(summary.asOf);
  const incomplete = summary.incompleteOccurrences;

  return (
    <section
      aria-label="Saldo do mês"
      className="rounded-lg bg-[var(--sidebar)] p-5 text-white sm:p-6"
    >
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <Term
          label={isCurrent ? "Disponível agora" : `Disponível em ${asOf}`}
          value={summary.availableNow}
          detail={isCurrent ? `Dinheiro confirmado até hoje, ${asOf}` : "Dinheiro confirmado"}
          prominent
        />
        <Term
          operator="+"
          label="A receber"
          value={summary.toReceive}
          detail="Receitas em aberto"
        />
        <Term operator="−" label="A pagar" value={summary.toPay} detail="Contas em aberto" />
        <Term
          operator="="
          label={`Previsto em ${dayAndMonth(lastDayOf(summary.competence))}`}
          value={summary.projectedBalance}
          detail="Se tudo em aberto for cumprido"
        />
      </dl>
      {incomplete > 0 ? (
        <p className="mt-5 rounded-md bg-white/10 px-3 py-2 text-sm leading-6">
          {incomplete === 1
            ? "1 lançamento sem valor definido está fora desta previsão."
            : `${incomplete} lançamentos sem valor definido estão fora desta previsão.`}
        </p>
      ) : null}
      <details className="group mt-4 border-t border-white/15 pt-1">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-[#d0e0da] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 [&::-webkit-details-marker]:hidden">
          De onde vem o disponível
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <p className="pb-1 text-sm leading-7 text-[#d0e0da]">
          Saldo inicial {formatMoney(summary.openingBalance)} + recebido{" "}
          {formatMoney(summary.received)} − pago {formatMoney(summary.paid)} ={" "}
          <strong className="text-white">{formatMoney(summary.availableNow)}</strong>. Estornos já
          estão descontados.
        </p>
      </details>
    </section>
  );
}

function Term({
  operator,
  label,
  value,
  detail,
  prominent = false,
}: {
  operator?: string;
  label: string;
  value: string;
  detail: string;
  prominent?: boolean;
}) {
  return (
    <div className="flex min-w-0 gap-3">
      {operator ? (
        <span aria-hidden="true" className="w-4 shrink-0 pt-5 text-xl text-[#8bc9ae]">
          {operator}
        </span>
      ) : null}
      <div className="min-w-0">
        <dt className="text-sm text-[var(--sidebar-muted)]">{label}</dt>
        <dd
          className={
            prominent
              ? "text-3xl font-semibold tracking-tight sm:text-4xl"
              : "text-2xl font-semibold leading-9 tracking-tight"
          }
        >
          {formatMoney(value)}
        </dd>
        <dd className="mt-0.5 text-xs text-[var(--sidebar-muted)]">{detail}</dd>
      </div>
    </div>
  );
}
