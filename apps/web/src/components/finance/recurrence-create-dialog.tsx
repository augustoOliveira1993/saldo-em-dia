"use client";

import { useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import { useCreateExpenseRule, useCreateIncomeSource } from "@/features/recurrences/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { competenceLabel, moneyInputToDecimal } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/app-providers";

type RuleKind = "INCOME" | "EXPENSE";

export function RecurrenceCreateDialog({
  initialKind,
  incomeSources,
  onClose,
  onCreated,
}: {
  initialKind: RuleKind;
  incomeSources: { id: string; name: string; amount: string }[];
  onClose: () => void;
  onCreated: (kind: RuleKind) => void;
}) {
  const { month } = useWorkspaceContext();
  const incomeMutation = useCreateIncomeSource();
  const expenseMutation = useCreateExpenseRule();
  const [kind, setKind] = useState<RuleKind>(initialKind);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("5");
  const [fundingChoice, setFundingChoice] = useState("SHARED");
  const [error, setError] = useState<string | null>(null);
  const income = kind === "INCOME";
  const isPending = incomeMutation.isPending || expenseMutation.isPending;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const common = {
        name: name.trim(),
        category: category.trim(),
        amount: moneyInputToDecimal(amount),
      };
      if (income) {
        await incomeMutation.mutateAsync({ ...common, expectedDay: Number(day) });
      } else {
        await expenseMutation.mutateAsync({
          ...common,
          dueDay: Number(day),
          ...(fundingChoice === "SHARED"
            ? { fundingType: "SHARED" }
            : { fundingType: "INCOME_SOURCE", fundingSourceId: fundingChoice }),
        });
      }
      onCreated(kind);
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Nova recorrência"
      description={`A regra gera um lançamento por mês, a partir de ${competenceLabel(month)}.`}
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Tipo
          <Select value={kind} onValueChange={(value) => setKind(value as RuleKind)}>
            <SelectTrigger aria-label="Tipo" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="EXPENSE">Conta que se repete</SelectItem>
              <SelectItem value="INCOME">Receita que se repete</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Nome
          <Input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={income ? "Ex.: Salário" : "Ex.: Energia elétrica"}
          />
        </label>
        <div className="grid grid-cols-2 items-start gap-4">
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
          <label className="block space-y-1.5 text-sm font-medium">
            Dia esperado
            <Input
              type="number"
              min={1}
              max={31}
              required
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
          </label>
        </div>
        <p className="!mt-2 text-xs text-muted-foreground">
          Em meses mais curtos, vale o último dia do mês.
        </p>
        <label className="block space-y-1.5 text-sm font-medium">
          Categoria
          <Input
            required
            maxLength={40}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder={income ? "Ex.: Salário" : "Ex.: Moradia"}
          />
        </label>
        {income ? null : (
          <ExpenseFundingSelect
            value={fundingChoice}
            sources={incomeSources}
            onValueChange={setFundingChoice}
          />
        )}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isPending}>
            <Save className="size-4" aria-hidden="true" />
            {isPending ? "Salvando…" : "Criar recorrência"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
