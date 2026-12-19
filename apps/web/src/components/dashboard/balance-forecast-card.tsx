"use client";

import { useState, type PointerEvent } from "react";
import type { MonthForecast } from "@saldo/contracts";
import { Card } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/utils";

const width = 420;
const height = 200;
const plot = { left: 62, right: 14, top: 16, bottom: 30 };
const DAY = 86_400_000;

const compactNumber = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function shortDate(date: string): string {
  return formatDate(date).slice(0, 5);
}

function axisTicks(minimum: number, maximum: number): number[] {
  const rough = (maximum - minimum) / 3 || 1;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= rough) ?? 10) * magnitude;
  const first = Math.floor(minimum / step);
  const last = Math.max(Math.ceil(maximum / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

export function BalanceForecastCard({ forecast }: { forecast: MonthForecast }) {
  const { balance, lowestBalance, today, overdue } = forecast;
  const last = balance.at(-1);
  if (!lowestBalance || !last) return null;
  const negative = lowestBalance.balance.startsWith("-");
  const when = lowestBalance.date === today ? "hoje" : `em ${shortDate(lowestBalance.date)}`;

  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:px-5">
        <h2 className="text-base font-semibold">Saldo até o fim do mês</h2>
        <p className="mt-0.5 text-sm leading-6 text-muted-foreground">
          {balance.length === 1 ? (
            <>Sem valores em aberto, o saldo deve continuar em {formatMoney(last.balance)}.</>
          ) : (
            <>
              {negative ? "O saldo fica negativo: " : "O ponto mais baixo é "}
              <strong className={negative ? "text-destructive" : "text-foreground"}>
                {formatMoney(lowestBalance.balance)} {when}
              </strong>
              .{overdue.count > 0 ? " A conta supõe que os atrasados sejam resolvidos já." : ""}
            </>
          )}
        </p>
      </div>
      {balance.length > 1 ? (
        <>
          <ForecastChart forecast={forecast} />
          <details className="border-t px-4 sm:px-5">
            <summary className="flex min-h-11 cursor-pointer items-center rounded-md text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Ver valores por data
            </summary>
            <table className="mb-4 w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Saldo previsto</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {balance.map((point, index) => (
                  <tr key={index}>
                    <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                      {index === 0
                        ? `Disponível em ${shortDate(point.date)}`
                        : shortDate(point.date)}
                    </th>
                    <td className="py-2 text-right font-medium">{formatMoney(point.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : null}
    </Card>
  );
}

function ForecastChart({ forecast }: { forecast: MonthForecast }) {
  const [active, setActive] = useState<number | null>(null);
  const { balance, lowestBalance } = forecast;
  const start = Date.parse(balance[0]!.date);
  const [year, month] = forecast.competence.split("-").map(Number);
  const end = Math.max(Date.UTC(year!, month!, 0), start + DAY);
  const points = balance.map((point) => ({ ...point, value: Number(point.balance) }));
  const values = points.map((point) => point.value);
  const ticks = axisTicks(Math.min(0, ...values), Math.max(0, ...values));
  const minimum = ticks[0]!;
  const range = ticks.at(-1)! - minimum;
  const x = (date: string) =>
    plot.left + ((Date.parse(date) - start) / (end - start)) * (width - plot.left - plot.right);
  const y = (value: number) =>
    plot.top + (1 - (value - minimum) / range) * (height - plot.top - plot.bottom);
  const line =
    `M${x(points[0]!.date)} ${y(points[0]!.value)}` +
    points
      .slice(1)
      .map((point) => `H${x(point.date)}V${y(point.value)}`)
      .join("") +
    `H${width - plot.right}`;
  const lowest = points.find(
    (point) => point.date === lowestBalance?.date && point.balance === lowestBalance.balance,
  )!;
  const endDate = new Date(end).toISOString().slice(0, 10);
  const activePoint = active === null ? null : points[active]!;

  function track(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * width;
    // Em uma linha em degraus, vale o último ponto que já passou.
    const index = points.findLastIndex((point) => x(point.date) <= position);
    setActive(Math.max(index, 0));
  }

  return (
    <div className="px-3 pb-3 sm:px-4">
      <div className="relative">
        <svg
          role="img"
          aria-label={`Saldo previsto de ${shortDate(points[0]!.date)} a ${shortDate(endDate)}. Menor valor: ${formatMoney(lowest.balance)} em ${shortDate(lowest.date)}. Valor final: ${formatMoney(points.at(-1)!.balance)}.`}
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full"
          onPointerMove={track}
          onPointerDown={track}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={plot.left}
                x2={width - plot.right}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 ? "stroke-foreground/40" : "stroke-border"}
              />
              <text
                x={plot.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[12px]"
              >
                {`${tick < 0 ? "−" : ""}R$ ${compactNumber.format(Math.abs(tick))}`}
              </text>
            </g>
          ))}
          <text x={plot.left} y={height - 8} className="fill-muted-foreground text-[12px]">
            {points[0]!.date === forecast.today ? "hoje" : shortDate(points[0]!.date)}
          </text>
          <text
            x={width - plot.right}
            y={height - 8}
            textAnchor="end"
            className="fill-muted-foreground text-[12px]"
          >
            {shortDate(endDate)}
          </text>
          <path
            d={line}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-primary"
          />
          {activePoint ? (
            <line
              x1={x(activePoint.date)}
              x2={x(activePoint.date)}
              y1={plot.top}
              y2={height - plot.bottom}
              className="stroke-foreground/40"
            />
          ) : null}
          <circle
            cx={x(lowest.date)}
            cy={y(lowest.value)}
            r={6}
            strokeWidth={2}
            className={
              lowest.value < 0 ? "fill-destructive stroke-card" : "fill-primary stroke-card"
            }
          />
        </svg>
        {activePoint ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background"
            style={{
              left: `${Math.min(Math.max((x(activePoint.date) / width) * 100, 22), 78)}%`,
            }}
          >
            {shortDate(activePoint.date)} · <strong>{formatMoney(activePoint.balance)}</strong>
          </div>
        ) : null}
      </div>
    </div>
  );
}
