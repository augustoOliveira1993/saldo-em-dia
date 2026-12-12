"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, CircleDollarSign } from "lucide-react";
import type { Occurrence } from "@saldo/contracts";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { formatMoney, moneyInputToDecimal } from "@/lib/utils";
import { useSettleOccurrence } from "@/features/settlements/hooks";

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function SettlementDialog({
  occurrence,
  open,
  onOpenChange,
}: {
  occurrence: Occurrence | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useSettleOccurrence(occurrence?.id ?? "");
  const [amount, setAmount] = useState(occurrence?.remainingAmount?.replace(".", ",") ?? "");
  const [settledOn, setSettledOn] = useState(todayInSaoPaulo);
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!occurrence) return;
    setFormError(null);
    try {
      await mutation.mutateAsync({
        amount: moneyInputToDecimal(amount),
        settledOn,
        ...(method.trim() ? { method: method.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível registrar a movimentação.",
      );
    }
  }

  const label = occurrence?.kind === "INCOME" ? "recebimento" : "pagamento";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Registrar ${label}`}
      {...(occurrence
        ? {
            description: `${occurrence.description} · saldo em aberto ${formatMoney(occurrence.remainingAmount)}`,
          }
        : {})}
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        {formError ? <Alert variant="destructive">{formError}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Valor recebido ou pago
          <Input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
            aria-describedby="settlement-limit"
          />
          <span id="settlement-limit" className="block text-xs font-normal text-muted-foreground">
            Você pode registrar uma parte do valor; o total não pode ultrapassar{" "}
            {formatMoney(occurrence?.remainingAmount)}.
          </span>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Data da movimentação
          <Input
            type="date"
            value={settledOn}
            max={todayInSaoPaulo()}
            onChange={(event) => setSettledOn(event.target.value)}
            required
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Meio (opcional)
          <Input
            maxLength={40}
            placeholder="Pix, dinheiro, cartão…"
            value={method}
            onChange={(event) => setMethod(event.target.value)}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Observação (opcional)
          <Input maxLength={280} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Feche sem registrar a movimentação.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Button>
          </Tooltip>
          <Tooltip content="Confirme o recebimento ou pagamento para atualizar os saldos.">
            <Button type="submit" disabled={mutation.isPending || !occurrence}>
              <CircleDollarSign className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Salvando…" : "Confirmar movimentação"}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}
