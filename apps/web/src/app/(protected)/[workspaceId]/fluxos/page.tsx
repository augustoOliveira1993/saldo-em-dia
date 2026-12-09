"use client";

import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useMovements } from "@/features/history/hooks";
import { useMonthSummary } from "@/features/dashboard/hooks";
import { formatDate, formatMoney } from "@/lib/utils";

export default function CashFlowPage() {
  const movements = useMovements();
  const summary = useMonthSummary();
  const chronological = [...(movements.data?.items ?? [])].reverse();
  const balances = chronological.reduce<{
    balance: bigint;
    entries: Array<{ item: (typeof chronological)[number]; balance: string }>;
  }>(
    (state, item) => {
      const balance = state.balance + toCents(item.signedAmount);
      return { balance, entries: [...state.entries, { item, balance: centsToMoney(balance) }] };
    },
    { balance: toCents(summary.data?.openingBalance ?? "0.00"), entries: [] },
  );
  const entries = [...balances.entries].reverse();
  const incoming = (movements.data?.items ?? [])
    .filter((item) => !item.signedAmount.startsWith("-"))
    .reduce((sum, item) => sum + toCents(item.signedAmount), 0n);
  const outgoing = (movements.data?.items ?? [])
    .filter((item) => item.signedAmount.startsWith("-"))
    .reduce((sum, item) => sum + toCents(item.signedAmount), 0n);

  return (
    <section>
      <PageHeader
        eyebrow="Movimentações realizadas"
        title="Fluxo de caixa"
        description="Veja como entradas e saídas alteraram o saldo ao longo da competência."
      />
      {movements.isError || summary.isError ? (
        <Alert variant="destructive" className="mb-4">
          Não foi possível carregar o fluxo de caixa.
        </Alert>
      ) : null}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Saldo de abertura",
            value: summary.data?.openingBalance ?? "0.00",
            icon: ChartNoAxesCombined,
          },
          { label: "Entradas registradas", value: centsToMoney(incoming), icon: ArrowDownLeft },
          {
            label: "Saídas registradas",
            value: centsToMoney(outgoing < 0n ? -outgoing : outgoing),
            icon: ArrowUpRight,
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{metric.label}</span>
                <Icon className="size-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-3 text-xl font-semibold">{formatMoney(metric.value)}</p>
            </Card>
          );
        })}
      </div>
      <Card className="overflow-hidden">
        <div className="border-b p-4 sm:px-5">
          <h2 className="text-sm font-semibold">Linha do tempo</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Saldo após cada registro, em ordem cronológica.
          </p>
        </div>
        {movements.isPending || summary.isPending ? (
          <div className="space-y-3 p-5">
            <div className="h-12 animate-pulse rounded bg-muted" />
            <div className="h-12 animate-pulse rounded bg-muted" />
            <div className="h-12 animate-pulse rounded bg-muted" />
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            title="Sem movimentações realizadas"
            description="O saldo de abertura será a base do seu fluxo. Registre recebimentos e pagamentos para acompanhar a evolução do caixa."
          />
        ) : (
          <ol className="divide-y">
            {entries.map(({ item, balance }) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-md ${item.signedAmount.startsWith("-") ? "bg-muted text-muted-foreground" : "bg-accent text-primary"}`}
                >
                  {item.signedAmount.startsWith("-") ? (
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  ) : (
                    <ArrowDownLeft className="size-4" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.description}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {formatDate(item.settledOn)}
                    {item.kind === "REVERSAL"
                      ? " · Estorno"
                      : item.method
                        ? ` · ${item.method}`
                        : ""}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span
                    className={`text-sm font-semibold ${item.signedAmount.startsWith("-") ? "text-foreground" : "text-primary"}`}
                  >
                    {formatMoney(item.signedAmount)}
                  </span>
                  <span className="mt-0.5 text-[11px] text-muted-foreground">
                    Saldo {formatMoney(balance)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </section>
  );
}

function toCents(value: string): bigint {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(value);
  if (!match) return 0n;
  const cents = BigInt(match[2] ?? "0") * 100n + BigInt(match[3] ?? "0");
  return match[1] ? -cents : cents;
}

function centsToMoney(value: bigint): string {
  const abs = value < 0n ? -value : value;
  return `${value < 0n ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
}
