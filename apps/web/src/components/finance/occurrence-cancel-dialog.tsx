"use client";

import { useState } from "react";
import { ArrowLeft, Ban } from "lucide-react";
import type { Occurrence } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { useCancelOccurrence } from "@/features/occurrences/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { formatMoney } from "@/lib/utils";

export function OccurrenceCancelDialog({
  occurrence,
  open,
  onOpenChange,
}: {
  occurrence: Occurrence | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useCancelOccurrence(occurrence?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!occurrence) return;
    setError(null);
    try {
      await mutation.mutateAsync({ version: occurrence.version });
      onOpenChange(false);
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancelar lançamento?"
      {...(occurrence
        ? { description: `${occurrence.description} · ${formatMoney(occurrence.expectedAmount)}` }
        : {})}
    >
      <div className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <p className="text-sm text-muted-foreground">
          O lançamento será marcado como cancelado. O histórico será mantido e nenhum movimento
          financeiro será apagado.
        </p>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Tooltip content="Mantenha o lançamento como está e feche esta confirmação.">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Button>
          </Tooltip>
          <Tooltip content="Cancele apenas o planejamento; os registros do histórico continuam preservados.">
            <Button
              type="button"
              variant="destructive"
              disabled={mutation.isPending || !occurrence}
              onClick={() => void cancel()}
            >
              <Ban className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
          </Tooltip>
        </div>
      </div>
    </Dialog>
  );
}
