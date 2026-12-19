"use client";

import { useState } from "react";
import Link from "next/link";
import { FileUp } from "lucide-react";
import type { Movement } from "@saldo/contracts";
import { ReverseDialog } from "@/components/finance/reverse-dialog";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { useMonthCashFlow } from "@/features/history/hooks";
import { useSession } from "@/features/workspaces/hooks";
import {
  movementType,
  movementTypeLabel,
  withSign,
  type MovementType,
} from "@/lib/finance/movement-label";
import { cn, competenceLabel, formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

export default function HistoryPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const cashFlow = useMonthCashFlow();
  const session = useSession();
  const [filter, setFilter] = useState<"ALL" | MovementType>("ALL");
  const [selected, setSelected] = useState<Movement | null>(null);
  const role = session.data?.workspaces.find((workspace) => workspace.id === workspaceId)?.role;
  const canWrite = role === "OWNER" || role === "EDITOR";
  const movements = (cashFlow.data?.days ?? []).flatMap((day) => day.movements).reverse();
  const visible = movements.filter(
    (movement) => filter === "ALL" || movementType(movement) === filter,
  );
  const filters = (
    [
      ["ALL", "Todas"],
      ["INCOME", "Recebimentos"],
      ["EXPENSE", "Pagamentos"],
      ["REVERSAL", "Estornos"],
    ] as const
  ).map(([value, label]) => ({
    value,
    label,
    count: movements.filter((movement) => value === "ALL" || movementType(movement) === value)
      .length,
  }));

  return (
    <section>
      <PageHeader
        eyebrow="Movimentações realizadas"
        title="Histórico"
        description={`Todo recebimento, pagamento e estorno de ${competenceLabel(month)}. Nada é apagado.`}
        actions={
          canWrite ? (
            <Button asChild variant="outline" size="lg">
              <Link href={workspaceHref(workspaceId, "historico/importar", month)}>
                <FileUp className="size-4" aria-hidden="true" />
                Importar planilha
              </Link>
            </Button>
          ) : null
        }
      />
      {cashFlow.isError ? (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          Não foi possível carregar o histórico.
          <Button variant="outline" size="sm" onClick={() => void cashFlow.refetch()}>
            Tentar novamente
          </Button>
        </Alert>
      ) : cashFlow.isPending ? (
        <div>
          <span className="sr-only">Carregando histórico</span>
          <div className="h-96 animate-pulse rounded-lg border bg-card" />
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b p-4 sm:px-5">
            <FilterTabs
              label="Tipo de movimentação"
              options={filters}
              value={filter}
              onValueChange={setFilter}
            />
          </div>
          {movements.length === 0 ? (
            <EmptyState
              title="Nenhuma movimentação neste mês"
              description="Quando você registrar um pagamento ou recebimento, ele aparecerá aqui."
            />
          ) : visible.length === 0 ? (
            <EmptyState
              title="Nenhuma movimentação deste tipo"
              description="Escolha outro filtro para ver o restante do mês."
            />
          ) : (
            <ul aria-label="Movimentações" className="divide-y">
              {visible.map((movement) => (
                <MovementRow
                  key={movement.id}
                  movement={movement}
                  canReverse={canWrite}
                  onReverse={() => setSelected(movement)}
                />
              ))}
            </ul>
          )}
        </Card>
      )}
      <ReverseDialog
        key={selected?.id ?? "closed"}
        movement={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </section>
  );
}

function MovementRow({
  movement,
  canReverse,
  onReverse,
}: {
  movement: Movement;
  canReverse: boolean;
  onReverse: () => void;
}) {
  const type = movementType(movement);
  const details = [
    movementTypeLabel[type],
    movement.method,
    movement.reason ?? movement.note,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5">
      <span className="w-11 shrink-0 text-sm font-semibold">
        {formatDate(movement.settledOn).slice(0, 5)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-words text-sm font-semibold">{movement.description}</span>
          {type === "REVERSAL" ? <Badge variant="warning">Estorno</Badge> : null}
          {movement.reversed ? <Badge variant="outline">Estornada</Badge> : null}
        </span>
        <span className="block break-words text-xs leading-5 text-muted-foreground">
          {details.join(" · ")}
        </span>
      </span>
      <span
        className={cn(
          "whitespace-nowrap text-sm font-semibold",
          !movement.signedAmount.startsWith("-") && "text-primary",
        )}
      >
        {withSign(formatMoney(movement.signedAmount))}
      </span>
      {canReverse ? (
        <span
          className={cn(
            "basis-full justify-end sm:flex sm:w-24 sm:basis-auto",
            movement.kind === "SETTLEMENT" && !movement.reversed ? "flex" : "hidden",
          )}
        >
          {movement.kind === "SETTLEMENT" && !movement.reversed ? (
            <Button
              variant="outline"
              size="lg"
              aria-label={`Estornar ${movement.description}, ${formatMoney(movement.signedAmount)}`}
              onClick={onReverse}
            >
              Estornar
            </Button>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
