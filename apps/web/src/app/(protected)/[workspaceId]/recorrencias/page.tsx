"use client";

import { useState } from "react";
import { PlayCircle, Plus } from "lucide-react";
import type { ExpenseRule, IncomeSource } from "@saldo/contracts";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { RecurrenceCreateDialog } from "@/components/finance/recurrence-create-dialog";
import {
  RecurrenceRuleEditor,
  type RecurrenceEditorMode,
  type RecurrenceRuleKind,
} from "@/components/finance/recurrence-rule-editor";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { useRecurrenceTotals, useRules } from "@/features/recurrences/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { cn, formatMoney } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

type RuleEntry = { kind: "INCOME"; rule: IncomeSource } | { kind: "EXPENSE"; rule: ExpenseRule };

type SelectedRule = {
  kind: RecurrenceRuleKind;
  rule: IncomeSource | ExpenseRule;
  mode: RecurrenceEditorMode;
};

type Tab = "EXPENSE" | "INCOME" | "REMOVED";

const EMPTY_TEXT: Record<Tab, { title: string; description: string }> = {
  EXPENSE: {
    title: "Nenhuma conta recorrente",
    description: "Cadastre o que se repete todo mês para não lançar de novo.",
  },
  INCOME: {
    title: "Nenhuma receita recorrente",
    description: "Cadastre um salário por pessoa para ligar cada conta à sua origem.",
  },
  REMOVED: {
    title: "Nenhuma recorrência removida",
    description: "O que você remover aparece aqui e pode ser reativado.",
  },
};

export default function RecurrencesPage() {
  const { workspaceId } = useWorkspaceContext();
  const [tab, setTab] = useState<Tab>("EXPENSE");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<SelectedRule | null>(null);
  const rules = useRules();
  const totals = useRecurrenceTotals();
  const session = useSession();
  const role = session.data?.workspaces.find((workspace) => workspace.id === workspaceId)?.role;
  const canWrite = role === "OWNER" || role === "EDITOR";

  const entries: RuleEntry[] = [
    ...(rules.data?.incomes ?? []).map((rule) => ({ kind: "INCOME" as const, rule })),
    ...(rules.data?.expenses ?? []).map((rule) => ({ kind: "EXPENSE" as const, rule })),
  ];
  const inTab = (entry: RuleEntry, value: Tab) =>
    value === "REMOVED" ? !entry.rule.active : entry.rule.active && entry.kind === value;
  const tabs = (
    [
      ["EXPENSE", "Contas"],
      ["INCOME", "Receitas"],
      ["REMOVED", "Removidas"],
    ] as const
  ).map(([value, label]) => ({
    value,
    label,
    count: entries.filter((entry) => inTab(entry, value)).length,
  }));
  const visible = entries
    .filter((entry) => inTab(entry, tab))
    .sort((left, right) => ruleDay(left) - ruleDay(right));

  return (
    <section>
      <PageHeader
        eyebrow="Planejamento mensal"
        title="Recorrências"
        description="Regras que criam os lançamentos de cada mês, sem duplicar."
        actions={
          canWrite ? (
            <Button type="button" size="lg" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Nova recorrência
            </Button>
          ) : null
        }
      />
      <div className="space-y-4">
        {role === "VIEWER" ? (
          <Alert>
            <strong>Somente leitura.</strong> Seu perfil pode consultar as regras, mas não
            alterá-las.
          </Alert>
        ) : null}
        {rules.isError || totals.isError ? (
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível carregar suas recorrências.
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void rules.refetch();
                void totals.refetch();
              }}
            >
              Tentar novamente
            </Button>
          </Alert>
        ) : null}
        {rules.data && totals.data ? (
          <>
            <Card className="p-4 sm:p-5">
              <dl className="grid gap-4 sm:grid-cols-3">
                {[
                  { label: "Entra todo mês", value: totals.data.income },
                  { label: "Sai todo mês", value: totals.data.expenses },
                  { label: "Sobra antes dos avulsos", value: totals.data.remaining, result: true },
                ].map((total) => (
                  <div key={total.label}>
                    <dt className="text-sm text-muted-foreground">{total.label}</dt>
                    <dd
                      className={cn(
                        "text-2xl font-semibold tracking-tight",
                        total.result &&
                          (total.value.startsWith("-") ? "text-destructive" : "text-primary"),
                      )}
                    >
                      {formatMoney(total.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card className="overflow-hidden">
              <div className="border-b p-4 sm:px-5">
                <FilterTabs
                  label="Tipo de regra"
                  options={tabs}
                  value={tab}
                  onValueChange={setTab}
                />
              </div>
              {visible.length === 0 ? (
                <EmptyState {...EMPTY_TEXT[tab]} />
              ) : (
                <ul
                  aria-label={tabs.find((option) => option.value === tab)!.label}
                  className="divide-y"
                >
                  {visible.map((entry) => (
                    <RuleRow
                      key={entry.rule.id}
                      entry={entry}
                      canWrite={canWrite}
                      onAction={(mode) => setSelected({ ...entry, mode })}
                    />
                  ))}
                </ul>
              )}
            </Card>
          </>
        ) : rules.isPending || totals.isPending ? (
          <div className="space-y-4">
            <span className="sr-only">Carregando recorrências</span>
            <div className="h-24 animate-pulse rounded-lg border bg-card" />
            <div className="h-96 animate-pulse rounded-lg border bg-card" />
          </div>
        ) : null}
      </div>
      {creating ? (
        <RecurrenceCreateDialog
          initialKind={tab === "INCOME" ? "INCOME" : "EXPENSE"}
          incomeSources={rules.data?.incomes.filter((source) => source.active) ?? []}
          onClose={() => setCreating(false)}
          onCreated={(kind) => {
            setCreating(false);
            setTab(kind);
          }}
        />
      ) : null}
      {selected ? (
        <RecurrenceRuleEditor
          key={`${selected.rule.id}:${selected.mode}`}
          kind={selected.kind}
          rule={selected.rule}
          mode={selected.mode}
          incomeSources={rules.data?.incomes ?? []}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </section>
  );
}

function ruleDay(entry: RuleEntry): number {
  return entry.kind === "INCOME" ? entry.rule.expectedDay : entry.rule.dueDay;
}

function RuleRow({
  entry,
  canWrite,
  onAction,
}: {
  entry: RuleEntry;
  canWrite: boolean;
  onAction: (mode: RecurrenceEditorMode) => void;
}) {
  const { kind, rule } = entry;
  const details = [
    rule.active ? null : kind === "INCOME" ? "Receita" : "Conta",
    rule.category,
    kind === "EXPENSE" && rule.fundingType !== "UNSPECIFIED"
      ? `Sai de ${expenseFundingLabel(rule.fundingType, rule.fundingSourceName)}`
      : null,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3 sm:flex-nowrap sm:px-5">
      <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-md bg-muted leading-tight">
        <span className="text-xs text-muted-foreground">dia</span>
        <strong className="text-base font-semibold">{ruleDay(entry)}</strong>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">{rule.name}</span>
        <span className="block text-xs leading-5 text-muted-foreground">{details.join(" · ")}</span>
      </span>
      <span className="whitespace-nowrap text-sm font-semibold">{formatMoney(rule.amount)}</span>
      {canWrite ? (
        <span className="flex basis-full justify-end gap-1.5 sm:basis-auto">
          {rule.active ? (
            <>
              <Button
                variant="outline"
                size="lg"
                aria-label={`Editar ${rule.name}`}
                onClick={() => onAction("edit")}
              >
                Editar
              </Button>
              <Button
                variant="ghost"
                size="lg"
                className="text-destructive"
                aria-label={`Remover recorrência ${rule.name}`}
                onClick={() => onAction("deactivate")}
              >
                Remover
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="lg"
              aria-label={`Reativar ${rule.name}`}
              onClick={() => onAction("reactivate")}
            >
              <PlayCircle className="size-4" aria-hidden="true" />
              Reativar
            </Button>
          )}
        </span>
      ) : null}
    </li>
  );
}
