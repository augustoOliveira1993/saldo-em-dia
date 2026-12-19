"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import type { MonthForecast } from "@saldo/contracts";
import { SettlementDialog } from "@/components/finance/settlement-dialog";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

type AgendaItem = MonthForecast["items"][number];

const VISIBLE_ITEMS = 6;
const relativeDay = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function MonthAgenda({
  forecast,
  canSettle,
}: {
  forecast: MonthForecast;
  canSettle: boolean;
}) {
  const [selected, setSelected] = useState<AgendaItem | null>(null);
  const { workspaceId, competence: month, items, overdue } = forecast;
  // Itens antigos sem valor não contam como atrasados e não devem passar à frente deles.
  const ordered = [
    ...items.filter((item) => item.overdue),
    ...items.filter((item) => !item.overdue),
  ];
  const hidden = ordered.length - VISIBLE_ITEMS;

  return (
    <Card className="overflow-hidden">
      <div className="border-b p-4 sm:px-5">
        <h2 className="text-base font-semibold">O que fazer agora</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Atrasados primeiro, depois por data.</p>
      </div>
      {overdue.count > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-destructive sm:px-5">
          <span className="flex flex-1 items-center gap-2 whitespace-nowrap">
            <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
            {overdue.count === 1
              ? "1 lançamento atrasado"
              : `${overdue.count} lançamentos atrasados`}
          </span>
          {overdue.toPay !== "0.00" ? <span>{formatMoney(overdue.toPay)} a pagar</span> : null}
          {overdue.toReceive !== "0.00" ? (
            <span>{formatMoney(overdue.toReceive)} a receber</span>
          ) : null}
        </div>
      ) : null}
      {ordered.length === 0 ? (
        <EmptyState
          title="Tudo em dia por aqui"
          description="Não há nada em aberto até o fim deste mês."
        />
      ) : (
        <ul aria-label="Lançamentos em aberto" className="divide-y">
          {ordered.slice(0, VISIBLE_ITEMS).map((item) => (
            <AgendaRow
              key={item.id}
              item={item}
              today={forecast.today}
              canSettle={canSettle}
              onSettle={() => setSelected(item)}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5 border-t px-4 py-1 text-sm sm:px-5">
        {hidden > 0 ? (
          <span className="flex-1 whitespace-nowrap text-muted-foreground">
            {hidden === 1 ? "Mais 1 lançamento" : `Mais ${hidden} lançamentos`} em aberto
          </span>
        ) : null}
        <FooterLink href={workspaceHref(workspaceId, "contas", month)}>Ver contas</FooterLink>
        <FooterLink href={workspaceHref(workspaceId, "receitas", month)}>Ver receitas</FooterLink>
      </div>
      <SettlementDialog
        key={selected?.id ?? "closed"}
        occurrence={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </Card>
  );
}

function AgendaRow({
  item,
  today,
  canSettle,
  onSettle,
}: {
  item: AgendaItem;
  today: string;
  canSettle: boolean;
  onSettle: () => void;
}) {
  const isIncome = item.kind === "INCOME";
  const action = isIncome ? "Receber" : "Pagar";
  const origin = isIncome
    ? item.category
    : expenseFundingLabel(item.fundingType, item.fundingSourceName);
  const detail = [
    isIncome ? "Receita" : "Conta",
    item.status === "PARTIAL" ? `falta parte de ${formatMoney(item.expectedAmount)}` : origin,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5">
      <span className="w-[76px] shrink-0">
        <span className="block text-sm font-semibold">
          {formatDate(item.expectedDate).slice(0, 5)}
        </span>
        <span
          className={cn(
            "block text-xs",
            item.overdue ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {relativeDay.format(daysBetween(today, item.expectedDate), "day")}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{item.description}</span>
        <span className="block text-xs leading-5 text-muted-foreground">{detail.join(" · ")}</span>
      </span>
      <span className="ml-[90px] flex basis-[calc(100%-90px)] items-center justify-between gap-3 sm:ml-0 sm:basis-auto">
        <span className={cn("whitespace-nowrap text-sm font-semibold", isIncome && "text-primary")}>
          {isIncome && item.remainingAmount ? "+ " : ""}
          {formatMoney(item.remainingAmount)}
        </span>
        {!canSettle ? null : item.remainingAmount ? (
          <Button
            variant="outline"
            size="lg"
            className="min-w-[96px]"
            aria-label={`${action} ${item.description}`}
            onClick={onSettle}
          >
            {action}
          </Button>
        ) : (
          <Button asChild variant="outline" size="lg" className="min-w-[96px]">
            <Link
              href={workspaceHref(
                item.workspaceId,
                isIncome ? "receitas" : "contas",
                item.competence,
              )}
              aria-label={`Definir valor de ${item.description}`}
            >
              Definir valor
            </Link>
          </Button>
        )}
      </span>
    </li>
  );
}

function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center rounded-md font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  );
}
