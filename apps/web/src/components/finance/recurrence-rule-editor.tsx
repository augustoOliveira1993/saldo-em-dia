"use client";

import { useState, type FormEvent } from "react";
import { Archive, PlayCircle, Save } from "lucide-react";
import type { ExpenseRule, IncomeSource } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import { Input } from "@/components/ui/input";
import { useUpdateExpenseRule, useUpdateIncomeSource } from "@/features/recurrences/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import {
  cn,
  competenceLabel,
  currentCompetence,
  formatMoney,
  moneyInputToDecimal,
} from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

export type RecurrenceRuleKind = "INCOME" | "EXPENSE";
export type RecurrenceEditorMode = "edit" | "deactivate" | "reactivate";

function nextCompetence(value: string): string {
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
  incomeSources,
  onClose,
}: {
  kind: RecurrenceRuleKind;
  rule: IncomeSource | ExpenseRule;
  mode: RecurrenceEditorMode;
  incomeSources: IncomeSource[];
  onClose: () => void;
}) {
  const { month } = useWorkspaceContext();
  const incomeMutation = useUpdateIncomeSource(rule.id);
  const expenseMutation = useUpdateExpenseRule(rule.id);
  const baseCompetence = maxCompetence(month, currentCompetence());
  const [name, setName] = useState(rule.name);
  const [category, setCategory] = useState(rule.category);
  const [amount, setAmount] = useState(rule.amount.replace(".", ","));
  const [day, setDay] = useState(
    String(kind === "INCOME" ? (rule as IncomeSource).expectedDay : (rule as ExpenseRule).dueDay),
  );
  const [effectiveFrom, setEffectiveFrom] = useState(baseCompetence);
  const sourceIds = new Set(
    incomeSources.filter((source) => source.active).map((source) => source.id),
  );
  const [fundingChoice, setFundingChoice] = useState(() =>
    kind === "EXPENSE" ? currentFundingChoice(rule as ExpenseRule, sourceIds) : "SHARED",
  );
  const [error, setError] = useState<string | null>(null);
  const isEditing = mode === "edit";
  const isDeactivating = mode === "deactivate";
  const mutationPending = incomeMutation.isPending || expenseMutation.isPending;
  const amountValue = normalizedMoney(amount);
  const hasChanges = (() => {
    if (!isEditing) return true;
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
      onClose();
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  const actionTitle = isEditing
    ? "Editar recorrência"
    : isDeactivating
      ? "Remover recorrência?"
      : "Reativar recorrência?";
  const actionVerb = isEditing
    ? "Salvar alteração"
    : isDeactivating
      ? "Remover recorrência"
      : "Reativar recorrência";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={actionTitle}
      description={`${rule.name} · ${formatMoney(rule.amount)} por mês`}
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
            <div className="grid grid-cols-2 items-start gap-4">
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
            </div>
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
            {kind === "EXPENSE" ? (
              <ExpenseFundingSelect
                value={fundingChoice}
                sources={incomeSources.filter((source) => source.active)}
                onValueChange={setFundingChoice}
                keepCurrentLabel={
                  (rule as ExpenseRule).fundingSourceName
                    ? `Manter origem atual · ${(rule as ExpenseRule).fundingSourceName}`
                    : "Manter origem atual"
                }
                allowUnspecified
              />
            ) : null}
          </>
        ) : (
          <p className="text-sm leading-6">
            {isDeactivating
              ? `A regra para de gerar lançamentos a partir de ${competenceLabel(effectiveFrom)} e vai para Removidas, de onde pode ser reativada.`
              : "A regra volta a gerar lançamentos. O histórico anterior é mantido."}
          </p>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Aplicar a partir de</legend>
          {[baseCompetence, nextCompetence(baseCompetence)].map((competence) => (
            <label
              key={competence}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2 text-sm",
                effectiveFrom === competence && "border-primary/30 bg-accent",
              )}
            >
              <input
                type="radio"
                name="effectiveFrom"
                value={competence}
                checked={effectiveFrom === competence}
                onChange={() => setEffectiveFrom(competence)}
                className="size-4 shrink-0 accent-primary"
              />
              <span className="font-medium first-letter:uppercase">
                {competenceLabel(competence)}
              </span>
            </label>
          ))}
        </fieldset>
        {isEditing ? (
          <Alert>
            {amountValue !== null && amountValue !== rule.amount ? (
              <strong className="block">
                De {formatMoney(rule.amount)} para {formatMoney(amountValue)} por mês.
              </strong>
            ) : null}
            O que está em aberto a partir de {competenceLabel(effectiveFrom)} também muda.
            Lançamentos já pagos e meses fechados ficam como estão.
          </Alert>
        ) : isDeactivating ? (
          <Alert>
            Lançamentos que já existem continuam no mês. Para tirá-los da previsão, cancele cada um
            em Contas ou Receitas.
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Voltar
          </Button>
          <Button
            type="submit"
            variant={isDeactivating ? "destructive" : "default"}
            disabled={mutationPending || (isEditing && !hasChanges)}
          >
            {isEditing ? (
              <Save className="size-4" aria-hidden="true" />
            ) : isDeactivating ? (
              <Archive className="size-4" aria-hidden="true" />
            ) : (
              <PlayCircle className="size-4" aria-hidden="true" />
            )}
            {mutationPending ? "Salvando…" : actionVerb}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
