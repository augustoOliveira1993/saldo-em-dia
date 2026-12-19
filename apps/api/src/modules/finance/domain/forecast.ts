export interface ForecastEntry {
  /** Data prevista, no formato AAAA-MM-DD. */
  date: string;
  /** Valor em aberto: positivo para receitas, negativo para contas. */
  signedCents: bigint;
}

export interface BalancePoint {
  date: string;
  balanceCents: bigint;
}

/**
 * Projeta o saldo a partir do disponível, supondo que cada pendência seja cumprida na data
 * prevista. O que já venceu entra em `firstDate`, o primeiro dia em que ainda pode ser cumprido.
 */
export function projectBalance(
  availableCents: bigint,
  asOf: string,
  firstDate: string,
  entries: ForecastEntry[],
): BalancePoint[] {
  const netByDate = new Map<string, bigint>();
  for (const entry of entries) {
    const date = entry.date < firstDate ? firstDate : entry.date;
    netByDate.set(date, (netByDate.get(date) ?? 0n) + entry.signedCents);
  }
  const points: BalancePoint[] = [{ date: asOf, balanceCents: availableCents }];
  let balanceCents = availableCents;
  for (const [date, netCents] of [...netByDate].sort(([a], [b]) => a.localeCompare(b))) {
    balanceCents += netCents;
    points.push({ date, balanceCents });
  }
  return points;
}

/** O primeiro ponto com o menor saldo. */
export function lowestBalance(points: BalancePoint[]): BalancePoint | null {
  return points.reduce<BalancePoint | null>(
    (lowest, point) =>
      lowest === null || point.balanceCents < lowest.balanceCents ? point : lowest,
    null,
  );
}
