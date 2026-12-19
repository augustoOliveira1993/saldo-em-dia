"use client";

import { useState, type PointerEvent } from "react";
import { axisTicks, compactMoney } from "@/components/charts/axis";
import { cn, formatDate, formatMoney } from "@/lib/utils";

export interface BalanceStep {
  date: string;
  balance: string;
}

const plot = { left: 62, right: 14, top: 16, bottom: 30 };
const DAY = 86_400_000;

export function shortDate(date: string): string {
  return formatDate(date).slice(0, 5);
}

/**
 * Saldo em degraus: a linha cheia é dinheiro confirmado e a tracejada, previsão.
 * Quando há os dois trechos, `projected` começa onde `realized` termina.
 */
export function BalanceStepChart({
  realized = [],
  projected,
  endDate,
  today,
  highlight,
  label,
  width = 420,
  height = 200,
  className,
}: {
  realized?: BalanceStep[];
  projected: BalanceStep[];
  endDate: string;
  today: string;
  /** Ponto marcado no gráfico; precisa existir em um dos trechos. */
  highlight?: BalanceStep;
  label: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const steps = [
    ...realized.map((step) => ({ ...step, isProjected: false })),
    ...projected.map((step) => ({ ...step, isProjected: true })),
  ].map((step) => ({ ...step, value: Number(step.balance) }));
  const first = steps[0];
  if (!first) return null;

  const start = Date.parse(first.date);
  const end = Math.max(Date.parse(endDate), start + DAY);
  const values = steps.map((step) => step.value);
  const ticks = axisTicks(Math.min(0, ...values), Math.max(0, ...values));
  const minimum = ticks[0]!;
  const range = ticks.at(-1)! - minimum;
  const x = (date: string) =>
    plot.left + ((Date.parse(date) - start) / (end - start)) * (width - plot.left - plot.right);
  const y = (value: number) =>
    plot.top + (1 - (value - minimum) / range) * (height - plot.top - plot.bottom);
  const path = (line: typeof steps, until: string) =>
    `M${x(line[0]!.date)} ${y(line[0]!.value)}` +
    line
      .slice(1)
      .map((step) => `H${x(step.date)}V${y(step.value)}`)
      .join("") +
    `H${x(until)}`;
  const realizedLine = steps.filter((step) => !step.isProjected);
  const projectedLine = steps.filter((step) => step.isProjected);
  const activeStep = active === null ? null : steps[active]!;

  function track(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * width;
    // Em uma linha em degraus, vale o último ponto que já passou.
    const index = steps.findLastIndex((step) => x(step.date) <= position);
    setActive(Math.max(index, 0));
  }

  return (
    <div className={cn("relative", className)}>
      <svg
        role="img"
        aria-label={label}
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
              {compactMoney(tick)}
            </text>
          </g>
        ))}
        <text x={plot.left} y={height - 8} className="fill-muted-foreground text-[12px]">
          {first.date === today ? "hoje" : shortDate(first.date)}
        </text>
        <text
          x={width - plot.right}
          y={height - 8}
          textAnchor="end"
          className="fill-muted-foreground text-[12px]"
        >
          {shortDate(new Date(end).toISOString().slice(0, 10))}
        </text>
        {projectedLine.length > 0 ? (
          <path
            d={path(projectedLine, endDate)}
            fill="none"
            strokeWidth={2}
            strokeDasharray="6 5"
            className="stroke-primary"
          />
        ) : null}
        {realizedLine.length > 0 ? (
          <path
            d={path(realizedLine, projectedLine[0]?.date ?? endDate)}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-primary"
          />
        ) : null}
        {activeStep ? (
          <line
            x1={x(activeStep.date)}
            x2={x(activeStep.date)}
            y1={plot.top}
            y2={height - plot.bottom}
            className="stroke-foreground/40"
          />
        ) : null}
        {highlight ? (
          <circle
            cx={x(highlight.date)}
            cy={y(Number(highlight.balance))}
            r={6}
            strokeWidth={2}
            className={cn(
              "stroke-card",
              highlight.balance.startsWith("-") ? "fill-destructive" : "fill-primary",
            )}
          />
        ) : null}
      </svg>
      {activeStep ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background"
          style={{
            left: `${Math.min(Math.max((x(activeStep.date) / width) * 100, 24), 76)}%`,
          }}
        >
          {shortDate(activeStep.date)} · <strong>{formatMoney(activeStep.balance)}</strong>
          {activeStep.isProjected && realizedLine.length > 0 ? " previsto" : ""}
        </div>
      ) : null}
    </div>
  );
}
