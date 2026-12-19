const compactNumber = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Marcas redondas que cobrem o intervalo inteiro. */
export function axisTicks(minimum: number, maximum: number): number[] {
  const rough = (maximum - minimum) / 3 || 1;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= rough) ?? 10) * magnitude;
  const first = Math.floor(minimum / step);
  const last = Math.max(Math.ceil(maximum / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

export function compactMoney(value: number): string {
  return `${value < 0 ? "−" : ""}R$ ${compactNumber.format(Math.abs(value))}`;
}
