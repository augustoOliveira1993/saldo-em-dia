import type { AnnualOverview } from "@saldo/contracts";
import { Card } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/utils";

const chartWidth = 920;
const chartHeight = 310;
const plot = { left: 82, right: 22, top: 18, bottom: 48 };
const plotWidth = chartWidth - plot.left - plot.right;
const plotHeight = chartHeight - plot.top - plot.bottom;

function numericMoney(value: string): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function compactMoney(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  if (absolute >= 10_000) {
    return `R$ ${(value / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  }
  return `R$ ${Math.round(value).toLocaleString("pt-BR")}`;
}

function monthShortLabel(competence: string): string {
  const date = new Date(`${competence}-01T00:00:00.000Z`);
  return new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
    .format(date)
    .replace(".", "");
}

function axisLabelValues(minimum: number, maximum: number): number[] {
  return Array.from({ length: 5 }, (_, index) => minimum + ((maximum - minimum) * index) / 4);
}

export function AnnualCashflowChart({ months }: { months: AnnualOverview["months"] }) {
  const values = months.flatMap((month) => [
    numericMoney(month.summary.received),
    numericMoney(month.summary.paid),
  ]);
  const rawMinimum = Math.min(0, ...values);
  const rawMaximum = Math.max(0, ...values);
  const padding = Math.max((rawMaximum - rawMinimum) * 0.12, 1);
  const minimum = rawMinimum < 0 ? rawMinimum - padding : 0;
  const maximum = rawMaximum > 0 ? rawMaximum + padding : 1;
  const range = maximum - minimum || 1;
  const yFor = (value: number) => plot.top + ((maximum - value) / range) * plotHeight;
  const baseline = yFor(0);
  const groupWidth = plotWidth / months.length;
  const barWidth = Math.min(20, groupWidth * 0.28);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4 sm:px-5">
        <div>
          <h2 id="annual-cashflow-title" className="text-sm font-semibold">
            Recebido e pago por mês
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Valores líquidos pela data da movimentação. Estornos podem reduzir o total do mês.
          </p>
        </div>
        <ChartLegend
          items={[
            { color: "bg-emerald-600 dark:bg-emerald-400", label: "Recebido" },
            { color: "bg-rose-600 dark:bg-rose-400", label: "Pago" },
          ]}
        />
      </div>
      <div className="overflow-x-auto p-3 sm:p-5">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto min-w-[660px] w-full"
          role="img"
          aria-labelledby="annual-cashflow-title annual-cashflow-description"
        >
          <desc id="annual-cashflow-description">
            Comparação mensal entre recebimentos e pagamentos efetivamente registrados.
          </desc>
          {axisLabelValues(minimum, maximum).map((value, index) => {
            const y = yFor(value);
            return (
              <g key={index}>
                <line
                  x1={plot.left}
                  x2={chartWidth - plot.right}
                  y1={y}
                  y2={y}
                  className={value === 0 ? "stroke-foreground/30" : "stroke-border"}
                  strokeDasharray={value === 0 ? undefined : "3 5"}
                />
                <text
                  x={plot.left - 10}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {compactMoney(value)}
                </text>
              </g>
            );
          })}
          {months.map((month, index) => {
            const center = plot.left + groupWidth * (index + 0.5);
            const received = numericMoney(month.summary.received);
            const paid = numericMoney(month.summary.paid);
            const receivedY = yFor(received);
            const paidY = yFor(paid);
            const receivedTop = Math.min(baseline, receivedY);
            const paidTop = Math.min(baseline, paidY);
            const receivedHeight = Math.abs(baseline - receivedY);
            const paidHeight = Math.abs(baseline - paidY);
            return (
              <g key={month.summary.competence}>
                <rect
                  x={center - barWidth - 2}
                  y={receivedTop}
                  width={barWidth}
                  height={receivedHeight}
                  rx={3}
                  className="fill-emerald-600 dark:fill-emerald-400"
                >
                  <title>
                    {month.summary.competence} · recebido {formatMoney(month.summary.received)}
                  </title>
                </rect>
                <rect
                  x={center + 2}
                  y={paidTop}
                  width={barWidth}
                  height={paidHeight}
                  rx={3}
                  className="fill-rose-600 dark:fill-rose-400"
                >
                  <title>
                    {month.summary.competence} · pago {formatMoney(month.summary.paid)}
                  </title>
                </rect>
                <text
                  x={center}
                  y={chartHeight - 15}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {monthShortLabel(month.summary.competence)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}

export function AnnualBalanceChart({ months }: { months: AnnualOverview["months"] }) {
  const availableValues = months.map((month) => numericMoney(month.summary.availableNow));
  const projectedValues = months.map((month) => numericMoney(month.summary.projectedBalance));
  const allValues = [...availableValues, ...projectedValues];
  const rawMinimum = Math.min(0, ...allValues);
  const rawMaximum = Math.max(0, ...allValues);
  const padding = Math.max((rawMaximum - rawMinimum) * 0.12, 1);
  const minimum = rawMinimum - padding;
  const maximum = rawMaximum + padding || 1;
  const range = maximum - minimum || 1;
  const yFor = (value: number) => plot.top + ((maximum - value) / range) * plotHeight;
  const xFor = (index: number) =>
    plot.left + (plotWidth * (index + 0.5)) / Math.max(months.length, 1);
  const availablePoints = availableValues
    .map((value, index) => `${xFor(index)},${yFor(value)}`)
    .join(" ");
  const projectedPoints = projectedValues
    .map((value, index) => `${xFor(index)},${yFor(value)}`)
    .join(" ");

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4 sm:px-5">
        <div>
          <h2 id="annual-balance-title" className="text-sm font-semibold">
            Saldo disponível e projeção
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            O saldo disponível é real até a data indicada; a linha tracejada estima o fim de cada
            mês.
          </p>
        </div>
        <ChartLegend
          items={[
            { color: "bg-primary", label: "Disponível na data" },
            { color: "bg-amber-600 dark:bg-amber-400", label: "Projetado no fim do mês" },
          ]}
        />
      </div>
      <div className="overflow-x-auto p-3 sm:p-5">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto min-w-[660px] w-full"
          role="img"
          aria-labelledby="annual-balance-title annual-balance-description"
        >
          <desc id="annual-balance-description">
            Evolução mensal do saldo disponível na data de consulta e do saldo projetado no fim do
            mês.
          </desc>
          {axisLabelValues(minimum, maximum).map((value, index) => {
            const y = yFor(value);
            return (
              <g key={index}>
                <line
                  x1={plot.left}
                  x2={chartWidth - plot.right}
                  y1={y}
                  y2={y}
                  className={value === 0 ? "stroke-foreground/30" : "stroke-border"}
                  strokeDasharray={value === 0 ? undefined : "3 5"}
                />
                <text
                  x={plot.left - 10}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {compactMoney(value)}
                </text>
              </g>
            );
          })}
          <polyline
            points={availablePoints}
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="text-primary"
          />
          <polyline
            points={projectedPoints}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray="7 6"
            className="text-amber-600 dark:text-amber-400"
          />
          {months.map((month, index) => {
            const x = xFor(index);
            const available = availableValues[index] ?? 0;
            const projected = projectedValues[index] ?? 0;
            return (
              <g key={month.summary.competence}>
                <circle cx={x} cy={yFor(available)} r={4} className="fill-primary">
                  <title>
                    Saldo disponível em {formatDate(month.summary.asOf)}:{" "}
                    {formatMoney(month.summary.availableNow)}
                  </title>
                </circle>
                <circle
                  cx={x}
                  cy={yFor(projected)}
                  r={3.5}
                  className="fill-amber-600 dark:fill-amber-400"
                >
                  <title>
                    Saldo projetado em {month.summary.competence}:{" "}
                    {formatMoney(month.summary.projectedBalance)}
                  </title>
                </circle>
                <text
                  x={x}
                  y={chartHeight - 15}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {monthShortLabel(month.summary.competence)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}

function ChartLegend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"
      aria-label="Legenda"
    >
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-2">
          <span className={`size-2.5 rounded-sm ${item.color}`} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
