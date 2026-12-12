"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import type { Movement } from "@saldo/contracts";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Tooltip } from "@/components/ui/tooltip";
import { useMovements } from "@/features/history/hooks";
import { useReverseMovement } from "@/features/settlements/hooks";
import { formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

function ReverseDialog({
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

export default function HistoryPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const query = useMovements();
  const [selected, setSelected] = useState<Movement | null>(null);
  return (
    <section>
      <PageHeader
        eyebrow="Auditoria financeira"
        title="Histórico"
        description="Consulte recebimentos, pagamentos e estornos registrados na competência selecionada."
        actions={
          <Button asChild variant="outline">
            <Link href={workspaceHref(workspaceId, "historico/importar", month)}>
              Importar planilha
            </Link>
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="border-b p-4 sm:px-5">
          <h2 className="text-sm font-semibold">Movimentações realizadas</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Cada registro mantém data, valor, meio e observação original.
          </p>
        </div>
        {query.isPending ? (
          <div className="space-y-3 p-5">
            <div className="h-10 animate-pulse rounded bg-muted" />
            <div className="h-10 animate-pulse rounded bg-muted" />
          </div>
        ) : query.isError ? (
          <div className="p-5">
            <Alert variant="destructive">Não foi possível carregar o histórico.</Alert>
          </div>
        ) : query.data.items.length === 0 ? (
          <EmptyState
            title="Nenhuma movimentação neste mês"
            description="Quando você registrar um pagamento ou recebimento, ele aparecerá aqui."
          />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr className="border-b bg-muted/40">
                  <TableHead>Movimentação</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Meio e observação</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((movement) => (
                  <tr key={movement.id} className="border-b last:border-0">
                    <TableCell>
                      <span className="block font-medium">{movement.description}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {movement.kind === "REVERSAL"
                          ? "Estorno"
                          : movement.signedAmount.startsWith("-")
                            ? "Pagamento"
                            : "Recebimento"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(movement.settledOn)}
                    </TableCell>
                    <TableCell>
                      <span className="block text-sm">{movement.method ?? "—"}</span>
                      <span className="mt-0.5 block max-w-56 truncate text-xs text-muted-foreground">
                        {movement.reason ?? movement.note ?? "Sem observação"}
                      </span>
                    </TableCell>
                    <TableCell
                      className={`whitespace-nowrap font-semibold ${movement.signedAmount.startsWith("-") ? "text-foreground" : "text-primary"}`}
                    >
                      {formatMoney(movement.signedAmount)}
                    </TableCell>
                    <TableCell>
                      {movement.kind === "REVERSAL" ? (
                        <Badge variant="warning">Estorno registrado</Badge>
                      ) : movement.reversed ? (
                        <Badge variant="outline">Estornada</Badge>
                      ) : (
                        <Badge variant="success">Confirmada</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {movement.kind === "SETTLEMENT" && !movement.reversed ? (
                        <Tooltip content="Registre um movimento inverso com um motivo e preserve este lançamento.">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-amber-200 text-amber-800 hover:bg-amber-50"
                            onClick={() => setSelected(movement)}
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            Estornar
                          </Button>
                        </Tooltip>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>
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
