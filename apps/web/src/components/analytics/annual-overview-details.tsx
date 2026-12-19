"use client";

import { useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";
import type { AnnualOverview } from "@saldo/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { cn, competenceLabel, formatDate, formatMoney } from "@/lib/utils";

type AnnualMonth = AnnualOverview["months"][number];

const occurrenceStatusLabel = {
  PLANNED: "Previsto",
  PARTIAL: "Parcial",
  SETTLED: "Concluído",
  CANCELLED: "Cancelado",
} as const;

export function AnnualMonthOverview({
  months,
  selectedCompetence,
}: {
  months: AnnualOverview["months"];
  selectedCompetence: string;
}) {
  const [opened, setOpened] = useState(selectedCompetence);
  const detailsTitle = useRef<HTMLHeadingElement>(null);
  const month = months.find(({ summary }) => summary.competence === opened) ?? months.at(-1);

  function open(competence: string) {
    flushSync(() => setOpened(competence));
    detailsTitle.current?.focus();
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="p-4 sm:px-5">
          <h2 className="text-base font-semibold">Mês a mês</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Abra um mês para ver os lançamentos e as movimentações dele.
          </p>
        </div>
        <TableWrap>
          <Table className="min-w-[820px]">
            <caption className="sr-only">Resumo financeiro mensal</caption>
            <thead>
              <tr className="border-y bg-muted/40">
                <TableHead>Mês</TableHead>
                <TableHead className="text-right">Recebido</TableHead>
                <TableHead className="text-right">Pago</TableHead>
                <TableHead className="text-right">Resultado</TableHead>
                <TableHead className="text-right">Disponível</TableHead>
                <TableHead className="text-right">Previsto no fim</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>
                  <span className="sr-only">Detalhes</span>
                </TableHead>
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map(({ summary, netFlow }) => (
                <tr
                  key={summary.competence}
                  className={cn(
                    "border-b last:border-0",
                    summary.competence === month?.summary.competence && "bg-accent/50",
                  )}
                >
                  <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-semibold">
                    {competenceLabel(summary.competence)}
                  </th>
                  <TableCell className="whitespace-nowrap py-2 text-right">
                    {formatMoney(summary.received)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2 text-right">
                    {formatMoney(summary.paid)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "whitespace-nowrap py-2 text-right font-semibold",
                      netFlow.startsWith("-") ? "text-destructive" : "text-primary",
                    )}
                  >
                    {formatMoney(netFlow)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2 text-right">
                    {formatMoney(summary.availableNow)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2 text-right">
                    {formatMoney(summary.projectedBalance)}
                  </TableCell>
                  <TableCell className="py-2">
                    <Badge variant={summary.monthStatus === "CLOSED" ? "outline" : "success"}>
                      {summary.monthStatus === "CLOSED" ? "Fechado" : "Aberto"}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-2 text-right">
                    <Button
                      variant="ghost"
                      size="lg"
                      className="text-primary"
                      aria-label={`Abrir ${competenceLabel(summary.competence)}`}
                      onClick={() => open(summary.competence)}
                    >
                      Abrir
                    </Button>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
      {month ? <MonthDetails month={month} titleRef={detailsTitle} /> : null}
    </>
  );
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function MonthDetails({
  month,
  titleRef,
}: {
  month: AnnualMonth;
  titleRef: Ref<HTMLHeadingElement>;
}) {
  const { summary } = month;
  return (
    <Card className="overflow-hidden">
      <div className="border-b p-4 sm:px-5">
        <h2
          ref={titleRef}
          tabIndex={-1}
          className="rounded-sm text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Detalhes de {competenceLabel(summary.competence)}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {countLabel(month.occurrences.length, "lançamento", "lançamentos")} ·{" "}
          {countLabel(month.movements.length, "movimentação", "movimentações")}
        </p>
      </div>
      <div className="space-y-6 p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">Orçamento e saldo</h3>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Metric label="Saldo de abertura" value={summary.openingBalance} />
            <Metric label="Receita planejada" value={summary.budgetIncome} />
            <Metric label="Contas planejadas" value={summary.budgetExpenses} />
            <Metric label="Saldo do orçamento" value={summary.budgetBalance} />
            <Metric label="Pendências em aberto" value={`${summary.openOccurrences}`} isCount />
          </dl>
          {summary.incompleteOccurrences > 0 ? (
            <p className="mt-3 text-xs text-amber-800">
              {summary.incompleteOccurrences} lançamento(s) sem valor definido não entram nos totais
              projetados.
            </p>
          ) : null}
        </div>

        <div>
          <h3 className="text-sm font-semibold">Lançamentos desta competência</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            O liquidado mostra o total atual vinculado ao lançamento, mesmo quando o dinheiro entrou
            ou saiu em outra competência.
          </p>
          {month.occurrences.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              Nenhum lançamento nesta competência.
            </p>
          ) : (
            <TableWrap className="mt-3">
              <Table>
                <caption className="sr-only">
                  Lançamentos de {competenceLabel(summary.competence)}
                </caption>
                <thead>
                  <tr className="border-b">
                    <TableHead>Data prevista</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Lançamento</TableHead>
                    <TableHead>Previsto</TableHead>
                    <TableHead>Liquidado</TableHead>
                    <TableHead>Em aberto</TableHead>
                    <TableHead>Situação atual</TableHead>
                  </tr>
                </thead>
                <tbody>
                  {month.occurrences.map((occurrence) => (
                    <tr key={occurrence.id} className="border-b last:border-0">
                      <TableCell className="whitespace-nowrap">
                        {formatDate(occurrence.expectedDate)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {occurrence.kind === "INCOME" ? "Receita" : "Conta"}
                      </TableCell>
                      <TableCell>
                        <span className="block min-w-36 font-medium">{occurrence.description}</span>
                        {occurrence.category ? (
                          <span className="text-xs text-muted-foreground">
                            {occurrence.category}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatMoney(occurrence.expectedAmount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatMoney(occurrence.settledAmount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {occurrence.status === "CANCELLED"
                          ? "—"
                          : formatMoney(occurrence.remainingAmount)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            occurrence.status === "SETTLED"
                              ? "success"
                              : occurrence.status === "CANCELLED"
                                ? "outline"
                                : occurrence.status === "PARTIAL"
                                  ? "warning"
                                  : "default"
                          }
                        >
                          {occurrenceStatusLabel[occurrence.status]}
                        </Badge>
                      </TableCell>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold">Movimentações registradas neste mês</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Entradas e saídas são listadas pela data efetiva; lançamentos de competências anteriores
            aparecem aqui quando pagos ou recebidos neste mês.
          </p>
          {month.movements.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              Nenhuma movimentação efetiva neste mês.
            </p>
          ) : (
            <TableWrap className="mt-3">
              <Table>
                <caption className="sr-only">
                  Movimentações de {competenceLabel(summary.competence)}
                </caption>
                <thead>
                  <tr className="border-b">
                    <TableHead>Data</TableHead>
                    <TableHead>Movimentação</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Competência</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Meio</TableHead>
                    <TableHead>Observação / motivo</TableHead>
                  </tr>
                </thead>
                <tbody>
                  {month.movements.map((movement) => (
                    <tr key={movement.id} className="border-b last:border-0">
                      <TableCell className="whitespace-nowrap">
                        {formatDate(movement.settledOn)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span
                          className={
                            movement.kind === "REVERSAL"
                              ? "text-amber-800"
                              : movement.occurrenceKind === "INCOME"
                                ? "text-primary"
                                : "text-foreground"
                          }
                        >
                          {movementLabel(movement)}
                        </span>
                        {movement.reversed ? (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Estornado
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="min-w-40 font-medium">{movement.description}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {competenceLabel(movement.occurrenceCompetence)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatMoney(movement.amount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{movement.method ?? "—"}</TableCell>
                      <TableCell className="min-w-48">
                        {[movement.note, movement.reason].filter(Boolean).join(" · ") || "—"}
                      </TableCell>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </div>
      </div>
    </Card>
  );
}

function Metric({
  label,
  value,
  isCount = false,
}: {
  label: string;
  value: string;
  isCount?: boolean;
}) {
  return (
    <div className="rounded-md border bg-muted/30 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-semibold">{isCount ? value : formatMoney(value)}</dd>
    </div>
  );
}

function movementLabel(movement: AnnualOverview["months"][number]["movements"][number]): string {
  const action = movement.occurrenceKind === "INCOME" ? "recebimento" : "pagamento";
  if (movement.kind === "REVERSAL") return `Estorno de ${action}`;
  return movement.occurrenceKind === "INCOME" ? "Recebimento" : "Pagamento";
}
