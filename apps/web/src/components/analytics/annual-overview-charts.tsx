import type { AnnualOverview } from "@saldo/contracts";
import { ChartLegend } from "@/components/charts/chart-legend";
import {
  createMonthScale,
  MonthAxes,
  MonthHitArea,
  monthChartHeight,
  monthChartSizes,
} from "@/components/charts/month-charts-scale";
import { Card } from "@/components/ui/card";
import { competenceLabel, formatDate, formatMoney } from "@/lib/utils";

type Months = AnnualOverview["months"];

export function AnnualCashflowChart({ months }: { months: Months }) {
  const competences = months.map(({ summary }) => summary.competence);
  const values = months.flatMap(({ summary }) => [Number(summary.received), Number(summary.paid)]);

  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:px-5">
        <h2 className="text-base font-semibold">Recebido e pago por mês</h2>
        <p className="mb-3 mt-0.5 text-sm text-muted-foreground">Estornos já descontados.</p>
        <ChartLegend
          items={[
            { label: "Recebido", className: "text-primary", shape: "bar" },
            { label: "Pago", className: "text-[#b26a12]", shape: "bar" },
          ]}
        />
      </div>
      <div className="px-3 pb-3 sm:px-4">
        {monthChartSizes.map(({ width, className }) => {
          const scale = createMonthScale(values, months.length, width);
          const barWidth = Math.min(20, scale.groupWidth * 0.36);
          const bar = (value: number) => ({
            y: Math.min(scale.y(0), scale.y(value)),
            width: barWidth,
            height: Math.abs(scale.y(0) - scale.y(value)),
            rx: 3,
          });
          return (
            <svg
              key={width}
              role="img"
              aria-label="Recebido e pago por mês. Os valores estão na tabela Mês a mês."
              viewBox={`0 0 ${width} ${monthChartHeight}`}
              className={`h-auto w-full ${className}`}
            >
              <MonthAxes competences={competences} width={width} scale={scale} />
              {months.map(({ summary }, index) => (
                <g key={summary.competence}>
                  <title>
                    {`${competenceLabel(summary.competence)}: recebido ${formatMoney(summary.received)}, pago ${formatMoney(summary.paid)}`}
                  </title>
                  <MonthHitArea index={index} scale={scale} />
                  <rect
                    x={scale.x(index) - barWidth - 1}
                    {...bar(Number(summary.received))}
                    className="fill-primary"
                  />
                  <rect
                    x={scale.x(index) + 1}
                    {...bar(Number(summary.paid))}
                    className="fill-[#b26a12]"
                  />
                </g>
              ))}
            </svg>
          );
        })}
      </div>
    </Card>
  );
}

export function AnnualBalanceChart({ months }: { months: Months }) {
  const competences = months.map(({ summary }) => summary.competence);
  const values = months.flatMap(({ summary }) => [
    Number(summary.availableNow),
    Number(summary.projectedBalance),
  ]);

  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:px-5">
        <h2 className="text-base font-semibold">Saldo no fim de cada mês</h2>
        <p className="mb-3 mt-0.5 text-sm text-muted-foreground">
          O previsto soma o que ainda está em aberto no mês.
        </p>
        <ChartLegend
          items={[
            { label: "Disponível", className: "text-primary", shape: "line" },
            { label: "Previsto", className: "text-[#b26a12]", shape: "dashed" },
          ]}
        />
      </div>
      <div className="px-3 pb-3 sm:px-4">
        {monthChartSizes.map(({ width, className }) => {
          const scale = createMonthScale(values, months.length, width);
          const points = (key: "availableNow" | "projectedBalance") =>
            months
              .map(({ summary }, index) => `${scale.x(index)},${scale.y(Number(summary[key]))}`)
              .join(" ");
          return (
            <svg
              key={width}
              role="img"
              aria-label="Saldo disponível e previsto no fim de cada mês. Os valores estão na tabela Mês a mês."
              viewBox={`0 0 ${width} ${monthChartHeight}`}
              className={`h-auto w-full ${className}`}
            >
              <MonthAxes competences={competences} width={width} scale={scale} />
              <polyline
                points={points("projectedBalance")}
                fill="none"
                strokeWidth={2}
                strokeDasharray="6 5"
                className="stroke-[#b26a12]"
              />
              <polyline
                points={points("availableNow")}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                className="stroke-primary"
              />
              {months.map(({ summary }, index) => (
                <g key={summary.competence}>
                  <title>
                    {`${competenceLabel(summary.competence)}: disponível ${formatMoney(summary.availableNow)} em ${formatDate(summary.asOf)}, previsto ${formatMoney(summary.projectedBalance)}`}
                  </title>
                  <MonthHitArea index={index} scale={scale} />
                  <circle
                    cx={scale.x(index)}
                    cy={scale.y(Number(summary.projectedBalance))}
                    r={5}
                    strokeWidth={2}
                    className="fill-card stroke-[#b26a12]"
                  />
                  <circle
                    cx={scale.x(index)}
                    cy={scale.y(Number(summary.availableNow))}
                    r={4}
                    className="fill-primary"
                  />
                </g>
              ))}
            </svg>
          );
        })}
      </div>
    </Card>
  );
}
