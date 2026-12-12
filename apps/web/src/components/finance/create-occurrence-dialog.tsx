"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { ApiClientError } from "@saldo/api-client";
import type { OccurrenceKind } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { useCreateOccurrence } from "@/features/occurrences/hooks";
import { useIncomeSources } from "@/features/recurrences/hooks";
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
  const isIncome = kind === "INCOME";
  const incomeSources = useIncomeSources(!isIncome);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [fundingChoice, setFundingChoice] = useState("SHARED");
  const [expectedDate, setExpectedDate] = useState(() => `${month}-01`);
  const [formError, setFormError] = useState<string | null>(null);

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
        ...(isIncome
          ? {}
          : {
              fundingType: fundingChoice === "SHARED" ? "SHARED" : "INCOME_SOURCE",
              ...(fundingChoice === "SHARED" ? {} : { fundingSourceId: fundingChoice }),
            }),
      });
      setDescription("");
      setCategory("");
      setAmount("");
      setFundingChoice("SHARED");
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
            placeholder={isIncome ? "Ex.: Trabalho extra" : "Ex.: Portão — Paulinho"}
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
        {!isIncome ? (
          <ExpenseFundingSelect
            value={fundingChoice}
            sources={incomeSources.data ?? []}
            onValueChange={setFundingChoice}
          />
        ) : null}
        {!isIncome && incomeSources.isError ? (
          <Alert variant="destructive">
            Não foi possível carregar os salários. Tente novamente para escolher a origem da conta.
          </Alert>
        ) : null}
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
          <Tooltip content="Feche sem criar este lançamento.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Cancelar
            </Button>
          </Tooltip>
          <Tooltip content="Salve este lançamento avulso na competência selecionada.">
            <Button
              type="submit"
              disabled={mutation.isPending || expectedDate.slice(0, 7) !== month}
            >
              <Save className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Salvando…" : "Salvar lançamento"}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}
