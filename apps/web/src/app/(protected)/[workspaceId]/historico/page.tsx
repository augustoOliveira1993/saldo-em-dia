"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import type { Movement } from "@saldo/contracts";
import { ReverseDialog } from "@/components/finance/reverse-dialog";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Tooltip } from "@/components/ui/tooltip";
import { useMovements } from "@/features/history/hooks";
import { formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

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
