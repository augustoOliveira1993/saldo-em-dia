"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import type { Movement } from "@saldo/contracts";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { useReverseMovement } from "@/features/settlements/hooks";
import { formatDate, formatMoney } from "@/lib/utils";

export function ReverseDialog({
  movement,
  open,
  onOpenChange,
}: {
  movement: Movement | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useReverseMovement(movement?.id ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!movement) return;
    setError(null);
    try {
      await mutation.mutateAsync({ reason: reason.trim() });
      setReason("");
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof ApiClientError
          ? cause.message
          : "Não foi possível estornar a movimentação.",
      );
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Estornar movimentação"
      {...(movement
        ? {
            description: `${movement.description} · ${formatMoney(movement.signedAmount)} em ${formatDate(movement.settledOn)}`,
          }
        : {})}
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <Alert>
          O estorno cria um novo registro com o valor inverso. O histórico original será mantido.
        </Alert>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Motivo do estorno
          <Input
            autoFocus
            required
            minLength={2}
            maxLength={240}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ex.: valor lançado na conta errada"
          />
        </label>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Feche sem registrar o estorno.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Button>
          </Tooltip>
          <Tooltip content="Registre o estorno com este motivo; o movimento original será preservado.">
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Estornando…" : "Confirmar estorno"}
            </Button>
          </Tooltip>
        </div>
      </form>
    </Dialog>
  );
}
