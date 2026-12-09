"use client";

import { useState, type FormEvent } from "react";
import { ApiClientError } from "@saldo/api-client";
import type { OccurrenceKind } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCreateOccurrence } from "@/features/occurrences/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import { moneyInputToDecimal } from "@/lib/utils";

export function CreateOccurrenceDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: OccurrenceKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { month } = useWorkspaceContext();
  const mutation = useCreateOccurrence();
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [expectedDate, setExpectedDate] = useState(() => `${month}-01`);
  const [formError, setFormError] = useState<string | null>(null);
  const isIncome = kind === "INCOME";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    try {
      await mutation.mutateAsync({
        kind,
        description: description.trim(),
        ...(category.trim() ? { category: category.trim() } : {}),
        amount: moneyInputToDecimal(amount),
        expectedDate,
        competence: month,
      });
      setDescription("");
      setCategory("");
      setAmount("");
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof ApiClientError ? error.message : "Confira os dados e tente novamente.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isIncome ? "Nova receita avulsa" : "Nova conta avulsa"}
      description="Este lançamento vale somente para a competência selecionada."
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        {formError ? <Alert variant="destructive">{formError}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Descrição
          <Input
            autoFocus
            required
            maxLength={80}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={isIncome ? "Ex.: Trabalho extra" : "Ex.: Consulta médica"}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Categoria (opcional)
          <Input
            maxLength={40}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder={isIncome ? "Extra" : "Saúde"}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium">
            Valor esperado
            <Input
              inputMode="decimal"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0,00"
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Data prevista
            <Input
              type="date"
              required
              value={expectedDate}
              onChange={(event) => setExpectedDate(event.target.value)}
            />
          </label>
        </div>
        {expectedDate.slice(0, 7) !== month ? (
          <Alert variant="destructive">
            A data prevista deve pertencer ao mês {month} selecionado.
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={mutation.isPending || expectedDate.slice(0, 7) !== month}>
            {mutation.isPending ? "Salvando…" : "Salvar lançamento"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
