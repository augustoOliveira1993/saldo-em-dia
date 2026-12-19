"use client";

import { useState } from "react";
import type { MonthLedger, Occurrence, OccurrenceUrgency } from "@saldo/contracts";
import { OccurrenceCancelDialog } from "@/components/finance/occurrence-cancel-dialog";
import { OccurrenceDetailDialog } from "@/components/finance/occurrence-detail-dialog";
import { OccurrenceEditDialog } from "@/components/finance/occurrence-edit-dialog";
import { SettlementDialog } from "@/components/finance/settlement-dialog";
import { EmptyState } from "@/components/layout/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { cn, formatDate, formatMoney, relativeDay } from "@/lib/utils";

type LedgerItem = MonthLedger["items"][number];
type LedgerGroup = MonthLedger["groups"][number];
type Action = { type: "settle" | "edit" | "cancel"; item: Occurrence };

const OPEN_URGENCIES: OccurrenceUrgency[] = ["OVERDUE", "INCOMPLETE", "NEXT_DAYS", "LATER"];

function groupTitle(urgency: OccurrenceUrgency, isIncome: boolean): string {
  switch (urgency) {
    case "OVERDUE":
      return "Atrasadas";
    case "INCOMPLETE":
      return "Sem valor definido";
    case "NEXT_DAYS":
      return "Próximos 7 dias";
    case "LATER":
      return "Mais adiante";
    case "SETTLED":
      return isIncome ? "Recebidas" : "Pagas";
    case "CANCELLED":
      return "Canceladas";
  }
}

function searchable(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function OccurrenceLedger({ ledger, canWrite }: { ledger: MonthLedger; canWrite: boolean }) {
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "OVERDUE" | "SETTLED">("ALL");
  const [search, setSearch] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  // Guarda o lançamento como estava ao abrir, para a API acusar conflito de versão.
  const [action, setAction] = useState<Action | null>(null);
  const isIncome = ledger.kind === "INCOME";
  const detail = ledger.items.find((item) => item.id === detailId) ?? null;

  const term = searchable(search.trim());
  const matches = (item: LedgerItem) =>
    searchable(
      [item.description, item.category, item.fundingSourceName].filter(Boolean).join(" "),
    ).includes(term);
  const inFilter = (urgency: OccurrenceUrgency) =>
    filter === "ALL" || (filter === "OPEN" ? OPEN_URGENCIES.includes(urgency) : filter === urgency);
  const countOf = (...urgencies: OccurrenceUrgency[]) =>
    ledger.items.filter((item) => urgencies.includes(item.urgency)).length;
  const filters = [
    { value: "ALL", label: "Todas", count: ledger.items.length },
    { value: "OPEN", label: "Em aberto", count: countOf(...OPEN_URGENCIES) },
    { value: "OVERDUE", label: "Atrasadas", count: countOf("OVERDUE") },
    { value: "SETTLED", label: groupTitle("SETTLED", isIncome), count: countOf("SETTLED") },
  ] as const;
  const groups = ledger.groups
    .filter((group) => inFilter(group.urgency))
    .map((group) => ({
      group,
      items: ledger.items.filter((item) => item.urgency === group.urgency && matches(item)),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-1.5">
          {filters.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                "min-h-11 rounded-md border px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === option.value
                  ? "border-primary/30 bg-accent text-primary"
                  : "border-transparent text-muted-foreground hover:bg-muted",
              )}
            >
              <span className="text-sm font-medium">
                {option.label} <span className="font-normal">{option.count}</span>
              </span>
            </button>
          ))}
        </div>
        <label className="w-full lg:max-w-xs">
          <span className="sr-only">Buscar lançamento</span>
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por descrição ou categoria"
          />
        </label>
      </div>
      {ledger.items.length === 0 ? (
        <EmptyState
          title={isIncome ? "Nenhuma receita neste mês" : "Nenhuma conta neste mês"}
          description="Inclua um lançamento avulso ou cadastre uma recorrência."
        />
      ) : groups.length === 0 ? (
        <div className="pb-8 text-center">
          <EmptyState
            title="Nenhum lançamento encontrado"
            description="Ajuste a busca ou volte a ver todos os lançamentos do mês."
          />
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setFilter("ALL");
              setSearch("");
            }}
          >
            Limpar filtros
          </Button>
        </div>
      ) : (
        groups.map(({ group, items }) => (
          <LedgerSection
            key={group.urgency}
            group={group}
            items={items}
            title={groupTitle(group.urgency, isIncome)}
            // Com busca ativa, o total do grupo não corresponde às linhas visíveis.
            showTotal={term === ""}
            today={ledger.today}
            canWrite={canWrite}
            onOpen={(item) => setDetailId(item.id)}
            onAction={setAction}
          />
        ))
      )}
      {detail ? (
        <OccurrenceDetailDialog
          key={detail.id}
          occurrence={detail}
          canWrite={canWrite}
          onAction={(type) => setAction({ type, item: detail })}
          onClose={() => setDetailId(null)}
        />
      ) : null}
      {action ? (
        <ActionDialog
          key={`${action.type}-${action.item.id}`}
          action={action}
          onClose={() => setAction(null)}
        />
      ) : null}
    </Card>
  );
}

function ActionDialog({ action, onClose }: { action: Action; onClose: () => void }) {
  const props = {
    occurrence: action.item,
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) onClose();
    },
  };
  if (action.type === "settle") return <SettlementDialog {...props} />;
  if (action.type === "edit") return <OccurrenceEditDialog {...props} />;
  return <OccurrenceCancelDialog {...props} />;
}

function LedgerSection({
  group,
  items,
  title,
  showTotal,
  today,
  canWrite,
  onOpen,
  onAction,
}: {
  group: LedgerGroup;
  items: LedgerItem[];
  title: string;
  showTotal: boolean;
  today: string;
  canWrite: boolean;
  onOpen: (item: LedgerItem) => void;
  onAction: (action: Action) => void;
}) {
  return (
    <section className="border-b last:border-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b bg-muted/40 px-4 py-2.5 sm:px-5">
        <h2
          className={cn("text-sm font-semibold", group.urgency === "OVERDUE" && "text-destructive")}
        >
          {title}{" "}
          <span className="font-normal text-muted-foreground">
            · {items.length === 1 ? "1 lançamento" : `${items.length} lançamentos`}
          </span>
        </h2>
        {showTotal && group.total ? (
          <span className="text-sm font-semibold">{formatMoney(group.total)}</span>
        ) : null}
      </div>
      <ul aria-label={title} className="divide-y">
        {items.map((item) => (
          <LedgerRow
            key={item.id}
            item={item}
            today={today}
            canWrite={canWrite}
            onOpen={() => onOpen(item)}
            onAction={onAction}
          />
        ))}
      </ul>
    </section>
  );
}

function LedgerRow({
  item,
  today,
  canWrite,
  onOpen,
  onAction,
}: {
  item: LedgerItem;
  today: string;
  canWrite: boolean;
  onOpen: () => void;
  onAction: (action: Action) => void;
}) {
  const isIncome = item.kind === "INCOME";
  const isOpen = OPEN_URGENCIES.includes(item.urgency);
  const isCancelled = item.urgency === "CANCELLED";
  const details = [
    item.category,
    item.recurring ? "Recorrente" : "Avulsa",
    !isIncome && item.fundingType !== "UNSPECIFIED"
      ? expenseFundingLabel(item.fundingType, item.fundingSourceName)
      : null,
  ].filter(Boolean);
  const needsAmount = item.urgency === "INCOMPLETE";
  const verb = needsAmount ? "Definir valor" : isIncome ? "Receber" : "Pagar";
  const amount = isCancelled
    ? item.expectedAmount
    : isOpen
      ? item.remainingAmount
      : item.settledAmount;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:flex-nowrap sm:px-5">
      <button
        type="button"
        onClick={onOpen}
        className="group flex min-h-11 min-w-0 basis-full items-center gap-3.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-1 sm:basis-0"
      >
        <span className="w-[76px] shrink-0">
          <span className="block text-sm font-semibold">
            {formatDate(item.expectedDate).slice(0, 5)}
          </span>
          {isOpen ? (
            <span
              className={cn(
                "block text-xs",
                item.urgency === "OVERDUE"
                  ? "font-medium text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {relativeDay(today, item.expectedDate)}
            </span>
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "truncate text-sm font-semibold underline-offset-4 group-hover:underline",
                isCancelled && "text-muted-foreground line-through",
              )}
            >
              {item.description}
            </span>
            {item.status === "PARTIAL" ? (
              <Badge variant="warning" className="shrink-0">
                Parcial
              </Badge>
            ) : null}
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">
            {details.join(" · ")}
          </span>
        </span>
      </button>
      <span className="ml-[90px] flex min-h-9 basis-[calc(100%-90px)] items-center justify-between gap-3 sm:ml-0 sm:basis-auto sm:justify-end">
        <span className="whitespace-nowrap sm:text-right">
          <span
            className={cn(
              "block text-sm font-semibold",
              isCancelled && "font-normal text-muted-foreground",
            )}
          >
            {formatMoney(amount)}
          </span>
          {item.status === "PARTIAL" ? (
            <span className="block text-xs text-muted-foreground">
              de {formatMoney(item.expectedAmount)}
            </span>
          ) : null}
        </span>
        {canWrite && isOpen ? (
          <Button
            variant="outline"
            size="lg"
            className="min-w-[96px]"
            aria-label={`${verb}${needsAmount ? " de" : ""} ${item.description}`}
            onClick={() => onAction({ type: needsAmount ? "edit" : "settle", item })}
          >
            {verb}
          </Button>
        ) : null}
      </span>
    </li>
  );
}
