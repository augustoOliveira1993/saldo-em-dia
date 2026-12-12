"use client";

import { useState, type FormEvent } from "react";
import { Archive, ArrowLeft, PlayCircle, Save } from "lucide-react";
import type { ExpenseRule, IncomeSource } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpdateExpenseRule, useUpdateIncomeSource } from "@/features/recurrences/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { competenceLabel, currentCompetence, moneyInputToDecimal } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

export type RecurrenceRuleKind = "INCOME" | "EXPENSE";
export type RecurrenceEditorMode = "edit" | "deactivate" | "reactivate";

export function nextCompetence(value: string): string {
  const [yearPart, monthPart] = value.split("-");
  const year = Number(yearPart ?? "0");
  const month = Number(monthPart ?? "0");
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return value;
  const date = new Date(Date.UTC(year, month, 1));
  return date.toISOString().slice(0, 7);
}

function maxCompetence(first: string, second: string): string {
  return first > second ? first : second;
}

function normalizedMoney(value: string): string | null {
  try {
    return moneyInputToDecimal(value);
  } catch {
    return null;
  }
}

function currentFundingChoice(rule: ExpenseRule, availableSourceIds: Set<string>): string {
  if (rule.fundingType === "SHARED" || rule.fundingType === "UNSPECIFIED") {
    return rule.fundingType;
  }
  return rule.fundingSourceId && availableSourceIds.has(rule.fundingSourceId)
    ? rule.fundingSourceId
    : "KEEP_CURRENT";
}

export function RecurrenceRuleEditor({
  kind,
  rule,
  mode,
  open,
  incomeSources,
  onOpenChange,
}: {
  kind: RecurrenceRuleKind;
  rule: IncomeSource | ExpenseRule | null;
  mode: RecurrenceEditorMode;
  open: boolean;
  incomeSources: IncomeSource[];
  onOpenChange: (open: boolean) => void;
}) {
  const { month } = useWorkspaceContext();
  const incomeMutation = useUpdateIncomeSource(rule?.id ?? "");
  const expenseMutation = useUpdateExpenseRule(rule?.id ?? "");
  const baseCompetence = maxCompetence(month, currentCompetence());
  const [name, setName] = useState(rule?.name ?? "");
  const [category, setCategory] = useState(rule?.category ?? "");
  const [amount, setAmount] = useState(rule?.amount.replace(".", ",") ?? "");
  const [day, setDay] = useState(
    String(
      rule && kind === "INCOME"
        ? (rule as IncomeSource).expectedDay
        : ((rule as ExpenseRule | null)?.dueDay ?? 5),
    ),
  );
  const [effectiveFrom, setEffectiveFrom] = useState(baseCompetence);
  const sourceIds = new Set(
    incomeSources.filter((source) => source.active).map((source) => source.id),
  );
  const [fundingChoice, setFundingChoice] = useState(() =>
    kind === "EXPENSE" && rule ? currentFundingChoice(rule as ExpenseRule, sourceIds) : "SHARED",
  );
  const [error, setError] = useState<string | null>(null);
  const isEditing = mode === "edit";
  const isDeactivating = mode === "deactivate";
  const mutationPending = incomeMutation.isPending || expenseMutation.isPending;
  const amountValue = normalizedMoney(amount);
  const hasChanges = (() => {
    if (!rule || !isEditing) return true;
    if (kind === "INCOME") {
      const source = rule as IncomeSource;
      return (
        name.trim() !== source.name ||
        amountValue !== source.amount ||
        Number(day) !== source.expectedDay ||
        category.trim() !== source.category
      );
    }
    const expense = rule as ExpenseRule;
    return (
      name.trim() !== expense.name ||
      category.trim() !== expense.category ||
      amountValue !== expense.amount ||
      Number(day) !== expense.dueDay ||
      (fundingChoice !== "KEEP_CURRENT" &&
        fundingChoice !== currentFundingChoice(expense, sourceIds))
    );
  })();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rule) return;
    setError(null);
    try {
      if (kind === "INCOME") {
        const source = rule as IncomeSource;
        if (!isEditing) {
          await incomeMutation.mutateAsync({
            version: source.version,
            effectiveFrom,
            active: mode === "reactivate",
          });
        } else {
          const amountValue = moneyInputToDecimal(amount);
          await incomeMutation.mutateAsync({
            version: source.version,
            effectiveFrom,
            ...(name.trim() !== source.name ? { name: name.trim() } : {}),
            ...(amountValue !== source.amount ? { amount: amountValue } : {}),
            ...(Number(day) !== source.expectedDay ? { expectedDay: Number(day) } : {}),
            ...(category.trim() !== source.category ? { category: category.trim() } : {}),
          });
        }
      } else {
        const expense = rule as ExpenseRule;
        if (!isEditing) {
          await expenseMutation.mutateAsync({
            version: expense.version,
            effectiveFrom,
            active: mode === "reactivate",
          });
        } else {
          const amountValue = moneyInputToDecimal(amount);
          const baselineFunding = currentFundingChoice(expense, sourceIds);
          const fundingChanged =
            fundingChoice !== "KEEP_CURRENT" && fundingChoice !== baselineFunding;
          await expenseMutation.mutateAsync({
            version: expense.version,
            effectiveFrom,
            ...(name.trim() !== expense.name ? { name: name.trim() } : {}),
            ...(category.trim() !== expense.category ? { category: category.trim() } : {}),
            ...(amountValue !== expense.amount ? { amount: amountValue } : {}),
            ...(Number(day) !== expense.dueDay ? { dueDay: Number(day) } : {}),
            ...(fundingChanged
              ? fundingChoice === "SHARED" || fundingChoice === "UNSPECIFIED"
                ? { fundingType: fundingChoice }
                : { fundingType: "INCOME_SOURCE", fundingSourceId: fundingChoice }
              : {}),
          });
        }
      }
      onOpenChange(false);
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  const actionTitle = isEditing
    ? "Editar recorrência"
    : isDeactivating
      ? "Remover recorrência?"
      : "Reativar regra recorrente?";
  const actionVerb = isEditing
    ? "Salvar alteração"
    : isDeactivating
      ? "Remover recorrência"
      : "Confirmar reativação";

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={actionTitle}
      {...(rule
        ? { description: `${rule.name} · a partir de ${competenceLabel(effectiveFrom)}` }
        : {})}
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        {isEditing ? (
          <>
            <label className="block space-y-1.5 text-sm font-medium">
              Nome
              <Input
                name="name"
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Categoria
                <Input
                  name="category"
                  required
                  maxLength={40}
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Valor mensal
                <Input
                  name="amount"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </label>
            </div>
            {kind === "EXPENSE" ? (
              <ExpenseFundingSelect
                value={fundingChoice}
                sources={incomeSources.filter((source) => source.active)}
                onValueChange={setFundingChoice}
                keepCurrentLabel={
                  rule && (rule as ExpenseRule).fundingSourceName
                    ? `Manter origem atual · ${(rule as ExpenseRule).fundingSourceName}`
                    : "Manter origem atual"
                }
                allowUnspecified
              />
            ) : null}
            <label className="block space-y-1.5 text-sm font-medium">
              Dia esperado
              <Input
                name="day"
                type="number"
                min={1}
                max={31}
                required
                value={day}
                onChange={(event) => setDay(event.target.value)}
              />
            </label>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isDeactivating
              ? "A regra será arquivada e deixará de gerar novos lançamentos a partir da competência escolhida. Lançamentos já gerados continuam nas telas Contas ou Receitas; para removê-los do planejamento, cancele cada um nessa tela."
              : "A regra voltará a gerar lançamentos a partir da competência escolhida. O histórico anterior será mantido."}
          </p>
        )}
        <label className="block space-y-1.5 text-sm font-medium">
          Aplicar a partir de
          <Select value={effectiveFrom} onValueChange={setEffectiveFrom}>
            <SelectTrigger aria-label="Competência efetiva" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={baseCompetence}>{competenceLabel(baseCompetence)}</SelectItem>
              <SelectItem value={nextCompetence(baseCompetence)}>
                {competenceLabel(nextCompetence(baseCompetence))}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        {isEditing ? (
          <Alert>
            A regra e as ocorrências abertas a partir desta competência serão atualizadas. Itens
            liquidados e competências fechadas permanecem intactos.
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Feche esta janela sem aplicar a alteração.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Button>
          </Tooltip>
          <Tooltip
            content={
              isEditing
                ? "Aplique a revisão e atualize as ocorrências abertas a partir da competência escolhida."
                : isDeactivating
                  ? "Arquive a recorrência. Cancele separadamente os lançamentos já criados que não devam permanecer no planejamento."
                  : "Confirme a reativação para gerar lançamentos nas próximas competências."
            }
          >
            <Button
              type="submit"
              variant={isDeactivating ? "destructive" : "default"}
              className={
                mode === "reactivate" ? "bg-emerald-700 text-white hover:bg-emerald-800" : undefined
              }
              disabled={mutationPending || !rule || (isEditing && !hasChanges)}
            >
              {isEditing ? (
                <Save className="size-3.5" aria-hidden="true" />
              ) : isDeactivating ? (
                <Archive className="size-3.5" aria-hidden="true" />
              ) : (
                <PlayCircle className="size-3.5" aria-hidden="true" />
              )}
              {mutationPending ? "Salvando…" : actionVerb}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}
