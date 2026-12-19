import { cn } from "@/lib/utils";

/** `className` define a cor; `line` e `dashed` repetem o traço usado no gráfico. */
export function ChartLegend({
  items,
}: {
  items: { label: string; className: string; shape: "bar" | "line" | "dashed" }[];
}) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      aria-label="Legenda"
    >
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-2">
          <svg width="18" height="10" aria-hidden="true" className={cn("shrink-0", item.className)}>
            {item.shape === "bar" ? (
              <rect x="4" width="10" height="10" rx="2" fill="currentColor" />
            ) : (
              <line
                x1="0"
                x2="18"
                y1="5"
                y2="5"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeDasharray={item.shape === "dashed" ? "5 4" : undefined}
              />
            )}
          </svg>
          {item.label}
        </li>
      ))}
    </ul>
  );
}
