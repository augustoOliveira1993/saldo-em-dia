"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Save } from "lucide-react";
import type { Occurrence } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { useUpdateOccurrence } from "@/features/occurrences/hooks";
import { useIncomeSources } from "@/features/recurrences/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { formatMoney, moneyInputToDecimal } from "@/lib/utils";

export function OccurrenceEditDialog({
  occurrence,
  open,
  onOpenChange,
}: {
  occurrence: Occurrence | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useUpdateOccurrence(occurrence?.id ?? "");
  const sources = useIncomeSources(occurrence?.kind === "EXPENSE");
  const [description, setDescription] = useState(occurrence?.description ?? "");
  const [category, setCategory] = useState(occurrence?.category ?? "");
  const [amount, setAmount] = useState(occurrence?.expectedAmount?.replace(".", ",") ?? "");
  const [expectedDate, setExpectedDate] = useState(occurrence?.expectedDate ?? "");
  const [fundingChoice, setFundingChoice] = useState(() => {
    if (occurrence?.fundingType === "SHARED") return "SHARED";
    if (occurrence?.fundingType === "UNSPECIFIED") return "UNSPECIFIED";
    return "KEEP_CURRENT";
  });
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!occurrence) return;
    setError(null);
    try {
      const fundingChanged =
        occurrence.kind === "EXPENSE" &&
        fundingChoice !== "KEEP_CURRENT" &&
        !(fundingChoice === "SHARED" && occurrence.fundingType === "SHARED") &&
        !(fundingChoice === "UNSPECIFIED" && occurrence.fundingType === "UNSPECIFIED");
      await mutation.mutateAsync({
        version: occurrence.version,
        description: description.trim(),
        category: category.trim(),
        amount: moneyInputToDecimal(amount),
        expectedDate,
        ...(fundingChanged
          ? fundingChoice === "SHARED" || fundingChoice === "UNSPECIFIED"
            ? { fundingType: fundingChoice }
            : { fundingType: "INCOME_SOURCE", fundingSourceId: fundingChoice }
          : {}),
      });
      onOpenChange(false);
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  const isExpense = occurrence?.kind === "EXPENSE";
  const month = occurrence?.competence ?? "";
  const lastDay = month
    ? new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
        .toISOString()
        .slice(0, 10)
    : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Editar lançamento"
      {...(occurrence
        ? {
            description: `${occurrence.description} · ${formatMoney(occurrence.expectedAmount)} · competência ${occurrence.competence}`,
          }
        : {})}
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Descrição
          <Input
            name="description"
            required
            maxLength={80}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Categoria
          <Input
            name="category"
            maxLength={40}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
        </label>
        {isExpense ? (
          <>
            <ExpenseFundingSelect
              value={fundingChoice}
              sources={sources.data ?? []}
              onValueChange={setFundingChoice}
              keepCurrentLabel={
                occurrence?.fundingSourceName
                  ? `Manter origem atual · ${occurrence.fundingSourceName}`
                  : "Manter origem atual"
              }
              allowUnspecified
            />
            {sources.isError ? (
              <Alert variant="destructive">
                Não foi possível carregar as fontes de receita. Reabra a edição para tentar
                novamente.
              </Alert>
            ) : null}
          </>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium">
            Valor previsto
            <Input
              name="amount"
              inputMode="decimal"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-describedby="occurrence-edit-amount-help"
            />
            <span
              id="occurrence-edit-amount-help"
              className="text-xs font-normal text-muted-foreground"
            >
              Informe o valor com até 2 casas decimais.
            </span>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Data prevista
            <Input
              name="expectedDate"
              type="date"
              min={`${month}-01`}
              max={lastDay}
              required
              value={expectedDate}
              onChange={(event) => setExpectedDate(event.target.value)}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          A edição vale só para este lançamento. Registros de movimentação permanecem no histórico.
        </p>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Feche sem salvar as alterações deste formulário.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Button>
          </Tooltip>
          <Tooltip content="Salve a alteração deste lançamento e atualize os resumos do mês.">
            <Button type="submit" disabled={mutation.isPending || !occurrence}>
              <Save className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Salvando…" : "Salvar alteração"}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}
