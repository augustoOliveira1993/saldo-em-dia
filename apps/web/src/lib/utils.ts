import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...values: ClassValue[]): string {
  return twMerge(clsx(values));
}

export function formatMoney(value: string | null | undefined): string {
  if (value == null) return "A definir";
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return "A definir";
  const cents = (match[3] ?? "").padEnd(2, "0");
  const groupedUnits = (match[2] ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${match[1] ? "−" : ""}R$ ${groupedUnits},${cents}`;
}

export function moneyInputToDecimal(value: string, allowNegative = false): string {
  const typed = value.trim().replace(/\s/g, "");
  // "1.850,00" e "1.850": pontos a cada três dígitos são separadores de milhar.
  const normalized = /^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(typed)
    ? typed.replace(/\./g, "")
    : typed;
  const sign = allowNegative ? "-?" : "";
  if (new RegExp(`^${sign}\\d{1,12}(,\\d{1,2})?$`).test(normalized)) {
    return normalized.replace(",", ".").includes(".")
      ? normalized.replace(",", ".")
      : normalized + ".00";
  }
  if (new RegExp(`^${sign}\\d{1,12}(\\.\\d{1,2})?$`).test(normalized)) {
    return normalized.includes(".") ? normalized : normalized + ".00";
  }
  throw new Error("Informe um valor com até duas casas decimais, por exemplo 1.850,00.");
}

export function currentCompetence(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return year + "-" + month;
}

export function competenceLabel(value: string): string {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** Último dia do mês, no formato AAAA-MM-DD. */
export function competenceEnd(competence: string): string {
  const [year, month] = competence.split("-").map(Number);
  return new Date(Date.UTC(year!, month!, 0)).toISOString().slice(0, 10);
}

export function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return day + "/" + month + "/" + year;
}

const relativeDayFormat = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "há 4 dias", "hoje", "amanhã", "em 3 dias". */
export function relativeDay(today: string, date: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return relativeDayFormat.format(days, "day");
}

export function randomIdempotencyKey(): string {
  return crypto.randomUUID();
}
