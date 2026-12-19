"use client";

import { useState, type ComponentProps } from "react";
import { Ban, CircleDollarSign, PencilLine, RotateCcw } from "lucide-react";
import type { MonthLedger, Movement } from "@saldo/contracts";
import { ReverseDialog } from "@/components/finance/reverse-dialog";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useOccurrenceMovements } from "@/features/occurrences/hooks";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { cn, formatDate, formatMoney } from "@/lib/utils";

type LedgerItem = MonthLedger["items"][number];

function situation(item: LedgerItem): {
  label: string;
  variant: NonNullable<ComponentProps<typeof Badge>["variant"]>;
} {
  if (item.urgency === "CANCELLED") return { label: "Cancelada", variant: "outline" };
  if (item.urgency === "SETTLED") {
    return { label: item.kind === "INCOME" ? "Recebida" : "Paga", variant: "success" };
  }
  if (item.urgency === "OVERDUE") return { label: "Atrasada", variant: "destructive" };
  if (item.status === "PARTIAL") return { label: "Parcial", variant: "warning" };
  return { label: "Pendente", variant: "default" };
}

export function OccurrenceDetailDialog({
  occurrence,
  canWrite,
  onAction,
  onClose,
}: {
  occurrence: LedgerItem;
  canWrite: boolean;
  onAction: (type: "settle" | "edit" | "cancel") => void;
  onClose: () => void;
}) {
  const movements = useOccurrenceMovements(occurrence.id);
  const [reversing, setReversing] = useState<Movement | null>(null);
  const { status } = occurrence;
  const isIncome = occurrence.kind === "INCOME";
  const isOpen = status === "PLANNED" || status === "PARTIAL";
  const canSettle = canWrite && isOpen && occurrence.expectedAmount !== null;
  const { label, variant } = situation(occurrence);
  const facts: { label: string; value: string }[] = [
    { label: "Valor previsto", value: formatMoney(occurrence.expectedAmount) },
    { label: isIncome ? "Recebido" : "Pago", value: formatMoney(occurrence.settledAmount) },
  ];
  if (!isIncome) {
    facts.push({
      label: "Sai de",
      value: expenseFundingLabel(occurrence.fundingType, occurrence.fundingSourceName),
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={occurrence.description}
      description={[
        occurrence.category,
        occurrence.recurring ? "Recorrente" : "Avulsa",
        `previsto para ${formatDate(occurrence.expectedDate)}`,
      ]
        .filter(Boolean)
        .join(" · ")}
      {...(canSettle
        ? {
            footer: (
              <Button type="button" size="lg" onClick={() => onAction("settle")}>
                <CircleDollarSign className="size-4" aria-hidden="true" />
                {isIncome ? "Registrar recebimento" : "Registrar pagamento"}
              </Button>
            ),
          }
        : {})}
    >
      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">Em aberto</span>
            <Badge variant={variant}>{label}</Badge>
          </div>
          <p className="text-3xl font-semibold tracking-tight">
            {formatMoney(status === "CANCELLED" ? "0.00" : occurrence.remainingAmount)}
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <section className="border-t pt-4">
          <h3 className="text-sm font-semibold">Movimentações</h3>
          {movements.isPending ? (
            <div className="mt-3 h-12 animate-pulse rounded bg-muted" />
          ) : movements.isError ? (
            <Alert variant="destructive" className="mt-3">
              Não foi possível carregar as movimentações.
            </Alert>
          ) : movements.data.items.length === 0 ? (
            <p className="mt-1.5 text-sm text-muted-foreground">Nada registrado ainda.</p>
          ) : (
            <ul aria-label="Movimentações" className="divide-y">
              {movements.data.items.map((movement) => (
                <MovementRow
                  key={movement.id}
                  movement={movement}
                  onReverse={
                    canWrite && movement.kind === "SETTLEMENT" && !movement.reversed
                      ? () => setReversing(movement)
                      : null
                  }
                />
              ))}
            </ul>
          )}
        </section>
        {canWrite && status === "PLANNED" ? (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="lg" onClick={() => onAction("edit")}>
              <PencilLine className="size-4" aria-hidden="true" />
              Editar lançamento
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="border-red-200 text-red-700 hover:bg-red-50"
              onClick={() => onAction("cancel")}
            >
              <Ban className="size-4" aria-hidden="true" />
              Cancelar lançamento
            </Button>
          </div>
        ) : null}
        {canWrite && (status === "PARTIAL" || status === "SETTLED") ? (
          <Alert>
            Para editar ou cancelar, estorne antes as movimentações. Assim o histórico continua
            correto.
          </Alert>
        ) : null}
        {status === "CANCELLED" ? (
          <Alert>Este lançamento saiu da previsão. O histórico foi preservado.</Alert>
        ) : null}
      </div>
      {reversing ? (
        <ReverseDialog
          key={reversing.id}
          movement={reversing}
          open
          onOpenChange={(open) => {
            if (!open) setReversing(null);
          }}
        />
      ) : null}
    </Dialog>
  );
}

function MovementRow({
  movement,
  onReverse,
}: {
  movement: Movement;
  onReverse: (() => void) | null;
}) {
  const kindLabel =
    movement.kind === "REVERSAL" ? "Estorno" : movement.reversed ? "Estornada" : movement.method;
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-sm font-semibold",
            movement.reversed && "text-muted-foreground line-through",
          )}
        >
          {formatMoney(movement.signedAmount)}
        </span>
        <span className="block break-words text-xs leading-5 text-muted-foreground">
          {[formatDate(movement.settledOn), kindLabel, movement.reason ?? movement.note]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      {onReverse ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="border-amber-200 text-amber-800 hover:bg-amber-50"
          aria-label={`Estornar ${formatMoney(movement.signedAmount)} de ${formatDate(movement.settledOn)}`}
          onClick={onReverse}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Estornar
        </Button>
      ) : null}
    </li>
  );
}
