"use client";

import { useState, type FormEvent } from "react";
import {
  Archive,
  ArrowLeft,
  Eye,
  EyeOff,
  PencilLine,
  PlayCircle,
  Plus,
  Repeat2,
  Save,
} from "lucide-react";
import type { ExpenseRule, IncomeSource } from "@saldo/contracts";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import {
  useCreateExpenseRule,
  useCreateIncomeSource,
  useRules,
} from "@/features/recurrences/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import {
  RecurrenceRuleEditor,
  type RecurrenceEditorMode,
  type RecurrenceRuleKind,
} from "@/components/finance/recurrence-rule-editor";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { formatMoney, moneyInputToDecimal } from "@/lib/utils";

type RuleKind = "INCOME" | "EXPENSE";

type SelectedRule = {
  kind: RecurrenceRuleKind;
  rule: IncomeSource | ExpenseRule;
  mode: RecurrenceEditorMode;
};

function RuleDialog({
  kind,
  open,
  onOpenChange,
  incomeSources,
}: {
  kind: RuleKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  incomeSources: { id: string; name: string; amount: string }[];
}) {
  const incomeMutation = useCreateIncomeSource();
  const expenseMutation = useCreateExpenseRule();
  const mutation = kind === "INCOME" ? incomeMutation : expenseMutation;
  const [name, setName] = useState("");
  const [category, setCategory] = useState(kind === "INCOME" ? "Salário" : "Moradia");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("5");
  const [fundingChoice, setFundingChoice] = useState("SHARED");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const common = {
        name: name.trim(),
        category: category.trim(),
        amount: moneyInputToDecimal(amount),
      };
      if (kind === "INCOME")
        await incomeMutation.mutateAsync({ ...common, expectedDay: Number(day) });
      else
        await expenseMutation.mutateAsync({
          ...common,
          dueDay: Number(day),
          fundingType: fundingChoice === "SHARED" ? "SHARED" : "INCOME_SOURCE",
          ...(fundingChoice === "SHARED" ? {} : { fundingSourceId: fundingChoice }),
        });
      setName("");
      setAmount("");
      setFundingChoice("SHARED");
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof ApiClientError ? cause.message : "Confira os dados e tente novamente.",
      );
    }
  }

  const income = kind === "INCOME";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={income ? "Nova receita recorrente" : "Nova conta recorrente"}
      description={
        income
          ? "Cadastre uma fonte por pessoa para separar salários, como Augusto e Alessandra."
          : "A regra cria a conta mensal e mantém a origem do dinheiro nos próximos meses."
      }
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Nome
          <Input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={income ? "Salário do Augusto" : "Salário da babá"}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium">
            Categoria
            <Input
              required
              maxLength={40}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Valor mensal
            <Input
              required
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
        </div>
        {!income ? (
          <ExpenseFundingSelect
            value={fundingChoice}
            sources={incomeSources}
            onValueChange={setFundingChoice}
          />
        ) : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Dia esperado
          <input
            type="number"
            min={1}
            max={31}
            required
            value={day}
            onChange={(event) => setDay(event.target.value)}
            className="flex h-10 w-full rounded-md border bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Em meses mais curtos, o dia é ajustado para o último dia do mês.
          </span>
        </label>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Feche sem criar esta regra recorrente.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Cancelar
            </Button>
          </Tooltip>
          <Tooltip content="Crie esta regra para gerar lançamentos nas competências seguintes.">
            <Button type="submit" disabled={mutation.isPending}>
              <Save className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Salvando…" : "Criar recorrência"}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}

export default function RecurrencesPage() {
  const [dialogKind, setDialogKind] = useState<RuleKind | null>(null);
  const [selectedRule, setSelectedRule] = useState<SelectedRule | null>(null);
  const [showInactiveRules, setShowInactiveRules] = useState(false);
  const { workspaceId } = useWorkspaceContext();
  const rules = useRules();
  const session = useSession();
  const role = session.data?.workspaces.find((workspace) => workspace.id === workspaceId)?.role;
  const canWrite = role === "OWNER" || role === "EDITOR";
  const inactiveCount =
    (rules.data?.incomes.filter((rule) => !rule.active).length ?? 0) +
    (rules.data?.expenses.filter((rule) => !rule.active).length ?? 0);
  return (
    <section>
      <PageHeader
        eyebrow="Planejamento mensal"
        title="Recorrências"
        description="Cadastre receitas e contas que se repetem. O sistema gera uma ocorrência por competência, sem duplicar lançamentos."
        actions={
          canWrite || inactiveCount > 0 ? (
            <>
              {inactiveCount > 0 ? (
                <Tooltip
                  content={
                    showInactiveRules
                      ? "Oculte as recorrências removidas da lista."
                      : `Mostre ${inactiveCount} recorrência(s) removida(s) para poder reativá-las.`
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={showInactiveRules}
                    onClick={() => setShowInactiveRules((visible) => !visible)}
                  >
                    {showInactiveRules ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                    {showInactiveRules ? "Ocultar inativas" : "Mostrar inativas"}
                  </Button>
                </Tooltip>
              ) : null}
              {canWrite ? (
                <>
                  <Tooltip content="Cadastre uma receita que se repete por competência.">
                    <Button
                      type="button"
                      variant="outline"
                      className="border-sky-200 text-sky-800 hover:bg-sky-50"
                      onClick={() => setDialogKind("INCOME")}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Nova receita
                    </Button>
                  </Tooltip>
                  <Tooltip content="Cadastre uma conta recorrente e escolha de qual saldo ela sai.">
                    <Button type="button" onClick={() => setDialogKind("EXPENSE")}>
                      <Plus className="size-4" aria-hidden="true" />
                      Nova conta
                    </Button>
                  </Tooltip>
                </>
              ) : null}
            </>
          ) : null
        }
      />
      {rules.isError ? (
        <Alert variant="destructive" className="mb-4">
          Não foi possível carregar suas regras recorrentes.
        </Alert>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {[
          {
            kind: "INCOME" as const,
            title: "Receitas recorrentes",
            entries: (rules.data?.incomes ?? []).map((rule) => ({ kind: "INCOME" as const, rule })),
          },
          {
            kind: "EXPENSE" as const,
            title: "Contas recorrentes",
            entries: (rules.data?.expenses ?? []).map((rule) => ({
              kind: "EXPENSE" as const,
              rule,
            })),
          },
        ].map((group) => {
          const visibleEntries = group.entries.filter(
            (entry) => entry.rule.active || showInactiveRules,
          );
          const hasInactiveEntries = group.entries.some((entry) => !entry.rule.active);
          return (
            <Card key={group.kind} className="overflow-hidden">
              <div className="flex items-center justify-between border-b p-4 sm:px-5">
                <div>
                  <h2 className="text-sm font-semibold">{group.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {group.entries.filter((entry) => entry.rule.active).length} ativa(s) ·{" "}
                    {group.entries.filter((entry) => !entry.rule.active).length} inativa(s)
                  </p>
                </div>
                <Repeat2 className="size-4 text-primary" aria-hidden="true" />
              </div>
              {rules.isPending ? (
                <div className="space-y-3 p-5">
                  <div className="h-12 animate-pulse rounded bg-muted" />
                  <div className="h-12 animate-pulse rounded bg-muted" />
                </div>
              ) : visibleEntries.length === 0 ? (
                <EmptyState
                  title={group.entries.length > 0 ? "Sem regras ativas" : "Sem regras recorrentes"}
                  description={
                    hasInactiveEntries
                      ? "As recorrências removidas estão ocultas. Mostre as inativas se quiser reativar alguma."
                      : "Cadastre uma regra para gerar esse lançamento automaticamente a cada mês."
                  }
                />
              ) : (
                <ul className="divide-y">
                  {visibleEntries.map(({ kind, rule }) => (
                    <li key={rule.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5">
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-medium">{rule.name}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {rule.category} · dia{" "}
                          {kind === "INCOME"
                            ? (rule as IncomeSource).expectedDay
                            : (rule as ExpenseRule).dueDay}
                        </span>
                        {kind === "EXPENSE" ? (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Sai de{" "}
                            {expenseFundingLabel(
                              (rule as ExpenseRule).fundingType,
                              (rule as ExpenseRule).fundingSourceName,
                            )}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-semibold">{formatMoney(rule.amount)}</span>
                          <Badge variant={rule.active ? "success" : "outline"}>
                            {rule.active ? "Ativa" : "Inativa"}
                          </Badge>
                        </span>
                        {canWrite ? (
                          <span className="flex flex-wrap gap-2">
                            <Tooltip
                              content={`Edite o valor, a descrição e a competência efetiva de ${rule.name}.`}
                            >
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="border-sky-200 text-sky-800 hover:bg-sky-50"
                                aria-label={`Editar ${rule.name}`}
                                onClick={() => setSelectedRule({ kind, rule, mode: "edit" })}
                              >
                                <PencilLine className="size-3.5" aria-hidden="true" />
                                Editar
                              </Button>
                            </Tooltip>
                            <Tooltip
                              content={
                                rule.active
                                  ? `Remova ${rule.name} da lista ativa e interrompa novas gerações. Para remover lançamentos já criados, cancele-os em Contas ou Receitas.`
                                  : `Volte a gerar ${rule.name} a partir da competência escolhida.`
                              }
                            >
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={
                                  rule.active
                                    ? "border-red-200 text-red-700 hover:bg-red-50"
                                    : "border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                                }
                                aria-label={`${rule.active ? "Remover recorrência" : "Reativar"} ${rule.name}`}
                                onClick={() =>
                                  setSelectedRule({
                                    kind,
                                    rule,
                                    mode: rule.active ? "deactivate" : "reactivate",
                                  })
                                }
                              >
                                {rule.active ? (
                                  <Archive className="size-3.5" aria-hidden="true" />
                                ) : (
                                  <PlayCircle className="size-3.5" aria-hidden="true" />
                                )}
                                {rule.active ? "Remover" : "Reativar"}
                              </Button>
                            </Tooltip>
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      <RuleDialog
        key={`rule-create-${dialogKind ?? "closed"}`}
        kind={dialogKind ?? "INCOME"}
        open={dialogKind !== null}
        incomeSources={rules.data?.incomes.filter((source) => source.active) ?? []}
        onOpenChange={(open) => {
          if (!open) setDialogKind(null);
        }}
      />
      <RecurrenceRuleEditor
        key={
          selectedRule
            ? `rule-editor-${selectedRule.kind}:${selectedRule.rule.id}:${selectedRule.mode}`
            : "rule-editor-closed"
        }
        kind={selectedRule?.kind ?? "INCOME"}
        rule={selectedRule?.rule ?? null}
        mode={selectedRule?.mode ?? "edit"}
        open={selectedRule !== null}
        incomeSources={rules.data?.incomes ?? []}
        onOpenChange={(open) => {
          if (!open) setSelectedRule(null);
        }}
      />
    </section>
  );
}
