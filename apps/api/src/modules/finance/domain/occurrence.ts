import type { MonthlyOccurrence, CashMovement } from "../../../generated/prisma/client.js";
import type { OccurrenceUrgency } from "@saldo/contracts";
import { centsToMoney } from "./money.js";

export type OccurrenceWithMovements = MonthlyOccurrence & {
  movements: CashMovement[];
  fundingSource?: { name: string } | null;
};

export function settledCentsFor(occurrence: OccurrenceWithMovements, throughDate?: Date): bigint {
  const direction = occurrence.kind === "INCOME" ? 1n : -1n;
  return occurrence.movements.reduce((sum, movement) => {
    if (throughDate && movement.settledOn.getTime() > throughDate.getTime()) return sum;
    return sum + movement.signedAmountCents * direction;
  }, 0n);
}

export function residualCentsFor(
  occurrence: OccurrenceWithMovements,
  throughDate?: Date,
): bigint | null {
  if (occurrence.expectedCents === null) return null;
  const residual = occurrence.expectedCents - settledCentsFor(occurrence, throughDate);
  return residual > 0n ? residual : 0n;
}

export function occurrenceStatus(
  occurrence: OccurrenceWithMovements,
  throughDate?: Date,
): "PLANNED" | "PARTIAL" | "SETTLED" | "CANCELLED" {
  if (occurrence.cancelledAt) return "CANCELLED";
  if (occurrence.expectedCents === null) return "PLANNED";
  const settled = settledCentsFor(occurrence, throughDate);
  if (settled <= 0n) return "PLANNED";
  return settled >= occurrence.expectedCents ? "SETTLED" : "PARTIAL";
}

/** Atrasado é o que venceu antes de hoje e ainda tem valor em aberto. */
export function isOverdue(occurrence: OccurrenceWithMovements, today: string): boolean {
  if (occurrence.cancelledAt) return false;
  const residual = residualCentsFor(occurrence);
  return (
    residual !== null && residual > 0n && occurrence.expectedDate.toISOString().slice(0, 10) < today
  );
}

export function occurrenceUrgency(
  occurrence: OccurrenceWithMovements,
  today: string,
): OccurrenceUrgency {
  if (occurrence.cancelledAt) return "CANCELLED";
  const residual = residualCentsFor(occurrence);
  if (residual === null) return "INCOMPLETE";
  if (residual === 0n) return "SETTLED";
  if (isOverdue(occurrence, today)) return "OVERDUE";
  const daysLeft = (occurrence.expectedDate.getTime() - Date.parse(today)) / 86_400_000;
  return daysLeft <= 7 ? "NEXT_DAYS" : "LATER";
}

export function serializeOccurrence(occurrence: OccurrenceWithMovements) {
  const settled = settledCentsFor(occurrence);
  const residual = residualCentsFor(occurrence);
  return {
    id: occurrence.id,
    workspaceId: occurrence.workspaceId,
    kind: occurrence.kind,
    competence: occurrence.competence,
    description: occurrence.description,
    category: occurrence.category,
    expectedAmount:
      occurrence.expectedCents === null ? null : centsToMoney(occurrence.expectedCents),
    expectedDate: occurrence.expectedDate.toISOString().slice(0, 10),
    fundingType: occurrence.kind === "EXPENSE" ? occurrence.fundingType : null,
    fundingSourceName: occurrence.fundingSource?.name ?? null,
    settledAmount: centsToMoney(settled),
    remainingAmount: residual === null ? null : centsToMoney(residual),
    status: occurrenceStatus(occurrence),
    recurring: occurrence.recurring,
    version: occurrence.version,
  };
}
