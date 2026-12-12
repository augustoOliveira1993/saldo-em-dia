import { ChevronDown } from "lucide-react";
import type { AnnualOverview } from "@saldo/contracts";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { competenceLabel, formatDate, formatMoney } from "@/lib/utils";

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
  return (
    <section className="space-y-3" aria-labelledby="annual-month-overview-title">
      <div>
        <h2 id="annual-month-overview-title" className="text-base font-semibold">
          Visão geral dos meses
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Recebimentos e pagamentos estão agrupados pela data real. Abra um mês para ver previsões e
          movimentações detalhadas.
        </p>
      </div>
      <Card>
        <TableWrap>
          <Table>
            <caption className="sr-only">Resumo financeiro mensal</caption>
            <thead>
              <tr className="border-b">
                <TableHead>Mês</TableHead>
                <TableHead>Recebido</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead>Saldo do mês</TableHead>
                <TableHead>Disponível em</TableHead>
                <TableHead>A receber</TableHead>
                <TableHead>A pagar</TableHead>
                <TableHead>Previsto no fim</TableHead>
                <TableHead>Situação</TableHead>
              </tr>
            </thead>
            <tbody>
              {months.map(({ summary, netFlow }) => (
                <tr key={summary.competence} className="border-b last:border-0">
                  <TableCell className="whitespace-nowrap font-medium">
                    {competenceLabel(summary.competence)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                    {formatMoney(summary.received)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-rose-700 dark:text-rose-400">
                    {formatMoney(summary.paid)}
                  </TableCell>
                  <TableCell
                    className={`whitespace-nowrap font-medium ${
                      netFlow.startsWith("-")
                        ? "text-rose-700 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {formatMoney(netFlow)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="block">{formatMoney(summary.availableNow)}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(summary.asOf)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatMoney(summary.toReceive)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatMoney(summary.toPay)}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">
                    {formatMoney(summary.projectedBalance)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={summary.monthStatus === "CLOSED" ? "outline" : "success"}>
                      {summary.monthStatus === "CLOSED" ? "Fechado" : "Aberto"}
                    </Badge>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <div className="space-y-3" aria-label="Detalhamento dos lançamentos por mês">
        {months.map((month) => (
          <MonthDetails
            key={month.summary.competence}
            month={month}
            initiallyOpen={month.summary.competence === selectedCompetence}
          />
        ))}
      </div>
    </section>
  );
}

function MonthDetails({ month, initiallyOpen }: { month: AnnualMonth; initiallyOpen: boolean }) {
  const { summary } = month;
  return (
    <Card className="overflow-hidden">
      <details open={initiallyOpen}>
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block text-sm font-semibold capitalize">
              {competenceLabel(summary.competence)}
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {month.occurrences.length} lançamento(s) · {month.movements.length} movimentação(ões)
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-3 text-right">
            <span className="hidden text-xs text-muted-foreground sm:block">
              Recebido {formatMoney(summary.received)} · pago {formatMoney(summary.paid)}
            </span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          </span>
        </summary>
        <div className="space-y-6 border-t p-4 sm:p-5">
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
              <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
                {summary.incompleteOccurrences} lançamento(s) sem valor definido não entram nos
                totais projetados.
              </p>
            ) : null}
          </div>

          <div>
            <h3 className="text-sm font-semibold">Lançamentos desta competência</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              O liquidado mostra o total atual vinculado ao lançamento, mesmo quando o dinheiro
              entrou ou saiu em outra competência.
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
                          <span className="block min-w-36 font-medium">
                            {occurrence.description}
                          </span>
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
              Entradas e saídas são listadas pela data efetiva; lançamentos de competências
              anteriores aparecem aqui quando pagos ou recebidos neste mês.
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
                                ? "text-amber-800 dark:text-amber-300"
                                : movement.occurrenceKind === "INCOME"
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-rose-700 dark:text-rose-400"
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
                        <TableCell className="min-w-40 font-medium">
                          {movement.description}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {competenceLabel(movement.occurrenceCompetence)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatMoney(movement.amount)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {movement.method ?? "—"}
                        </TableCell>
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
      </details>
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
