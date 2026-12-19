import { axisTicks, compactMoney } from "@/components/charts/axis";

export const monthChartHeight = 260;
export const monthChartPlot = { left: 66, right: 10, top: 14, bottom: 30 };
// O desenho é refeito para o celular em vez de encolher, para o texto continuar legível.
export const monthChartSizes = [
  { width: 330, className: "sm:hidden" },
  { width: 560, className: "hidden sm:block" },
] as const;

export interface MonthScale {
  ticks: number[];
  groupWidth: number;
  x: (index: number) => number;
  y: (value: number) => number;
}

export function createMonthScale(values: number[], count: number, width: number): MonthScale {
  const plot = monthChartPlot;
  const ticks = axisTicks(Math.min(0, ...values), Math.max(0, ...values));
  const minimum = ticks[0]!;
  const range = ticks.at(-1)! - minimum;
  const groupWidth = (width - plot.left - plot.right) / count;
  return {
    ticks,
    groupWidth,
    x: (index) => plot.left + groupWidth * (index + 0.5),
    y: (value) =>
      plot.top + (1 - (value - minimum) / range) * (monthChartHeight - plot.top - plot.bottom),
  };
}

function monthShortLabel(competence: string): string {
  return new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
    .format(new Date(`${competence}-01T00:00:00.000Z`))
    .replace(".", "");
}

export function MonthAxes({
  competences,
  width,
  scale,
}: {
  competences: string[];
  width: number;
  scale: MonthScale;
}) {
  // Com pouco espaço, mostra um mês sim, outro não, sempre com o mais recente.
  const every = scale.groupWidth < 28 ? 2 : 1;
  return (
    <>
      {scale.ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={monthChartPlot.left}
            x2={width - monthChartPlot.right}
            y1={scale.y(tick)}
            y2={scale.y(tick)}
            className={tick === 0 ? "stroke-foreground/40" : "stroke-border"}
          />
          <text
            x={monthChartPlot.left - 8}
            y={scale.y(tick) + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[12px]"
          >
            {compactMoney(tick)}
          </text>
        </g>
      ))}
      {competences.map((competence, index) =>
        (competences.length - 1 - index) % every === 0 ? (
          <text
            key={competence}
            x={scale.x(index)}
            y={monthChartHeight - 8}
            textAnchor="middle"
            className="fill-muted-foreground text-[12px]"
          >
            {monthShortLabel(competence)}
          </text>
        ) : null,
      )}
    </>
  );
}

/** Área de toque do mês inteiro, maior que a barra ou o ponto. */
export function MonthHitArea({ index, scale }: { index: number; scale: MonthScale }) {
  return (
    <rect
      x={scale.x(index) - scale.groupWidth / 2}
      y={monthChartPlot.top}
      width={scale.groupWidth}
      height={monthChartHeight - monthChartPlot.top - monthChartPlot.bottom}
      fill="transparent"
    />
  );
}
