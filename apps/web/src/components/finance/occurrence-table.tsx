"use client";

import { useState } from "react";
import type { Occurrence, OccurrenceKind } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { EmptyState } from "@/components/layout/empty-state";
import { formatDate, formatMoney } from "@/lib/utils";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { useOccurrences } from "@/features/occurrences/hooks";
import { SettlementDialog } from "@/components/finance/settlement-dialog";

const statusLabels = {
  PLANNED: "Pendente",
  PARTIAL: "Parcial",
  SETTLED: "Concluído",
  CANCELLED: "Cancelado",
} as const;

function statusVariant(
  status: Occurrence["status"],
): "default" | "success" | "warning" | "outline" {
  if (status === "SETTLED") return "success";
  if (status === "PARTIAL") return "warning";
  if (status === "CANCELLED") return "outline";
  return "default";
}

export function OccurrenceTable({ kind, title }: { kind: OccurrenceKind; title: string }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Occurrence | null>(null);
  const query = useOccurrences(kind, search);
  const isIncome = kind === "INCOME";

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-sm font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {query.data?.items.length ?? 0} lançamentos nesta competência
            </p>
          </div>
          <label className="w-full sm:max-w-xs">
            <span className="sr-only">Buscar lançamento</span>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por descrição"
            />
          </label>
        </div>
        {query.isPending ? (
          <div className="space-y-3 p-5" aria-label="Carregando lançamentos">
            <div className="h-10 animate-pulse rounded bg-muted" />
            <div className="h-10 animate-pulse rounded bg-muted" />
            <div className="h-10 animate-pulse rounded bg-muted" />
          </div>
        ) : query.isError ? (
          <div className="p-5">
            <Alert variant="destructive">
              Não foi possível carregar os lançamentos. Atualize a página ou tente novamente.
            </Alert>
          </div>
        ) : query.data.items.length === 0 ? (
          <EmptyState
            title="Nenhum lançamento encontrado"
            description="Inclua um lançamento avulso ou ajuste a busca para ver os registros deste mês."
          />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr className="border-b bg-muted/40">
                  <TableHead>Descrição</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Valor previsto</TableHead>
                  <TableHead>Em aberto</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((item) => (
                  <tr key={item.id} className="border-b last:border-0 hover:bg-muted/20">
                    <TableCell>
                      <span className="block font-medium">{item.description}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.category ?? (item.recurring ? "Recorrente" : "Avulso")}
                      </span>
                      {item.kind === "EXPENSE" ? (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Sai de {expenseFundingLabel(item.fundingType, item.fundingSourceName)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(item.expectedDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      {formatMoney(item.expectedAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatMoney(item.remainingAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(item.status)}>
                        {statusLabels[item.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.remainingAmount &&
                      item.remainingAmount !== "0.00" &&
                      item.status !== "CANCELLED" ? (
                        <Button size="sm" variant="outline" onClick={() => setSelected(item)}>
                          {isIncome ? "Registrar recebimento" : "Registrar pagamento"}
                        </Button>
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
      <SettlementDialog
        key={selected?.id ?? "closed"}
        occurrence={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </>
  );
}
