import type { Movement } from "@saldo/contracts";

export type MovementType = "INCOME" | "EXPENSE" | "REVERSAL";

export function movementType(movement: Movement): MovementType {
  if (movement.kind === "REVERSAL") return "REVERSAL";
  return movement.signedAmount.startsWith("-") ? "EXPENSE" : "INCOME";
}

export const movementTypeLabel: Record<MovementType, string> = {
  INCOME: "Recebimento",
  EXPENSE: "Pagamento",
  REVERSAL: "Estorno",
};

/** Valor com o sinal sempre visível, para distinguir entrada de saída sem depender da cor. */
export function withSign(formattedMoney: string): string {
  return /^[−-]/.test(formattedMoney) ? formattedMoney : `+${formattedMoney}`;
}
