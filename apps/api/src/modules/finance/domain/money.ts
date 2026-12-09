const MAX_SAFE_CENTS = BigInt(Number.MAX_SAFE_INTEGER);

export function parseMoneyToCents(value: string, allowNegative = false): bigint {
  const normalized = value.trim().replace(",", ".");
  const match = /^(-?)(\d{1,12})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match || (match[1] === "-" && !allowNegative)) {
    throw new Error("Informe um valor decimal sem separador de milhar e com até duas casas.");
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const units = BigInt(match[2] ?? "0");
  const cents = BigInt((match[3] ?? "").padEnd(2, "0") || "0");
  const result = sign * (units * 100n + cents);
  if (result > MAX_SAFE_CENTS || result < -MAX_SAFE_CENTS) {
    throw new Error("O valor excede o limite seguro.");
  }
  return result;
}

export function centsToMoney(cents: bigint): string {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const units = absolute / 100n;
  const remainder = String(absolute % 100n).padStart(2, "0");
  return (negative ? "-" : "") + String(units) + "." + remainder;
}

export function dayForCompetence(competence: string, day: number): string {
  const [yearPart, monthPart] = competence.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const actualDay = Math.min(Math.max(day, 1), lastDay);
  return yearPart + "-" + String(month).padStart(2, "0") + "-" + String(actualDay).padStart(2, "0");
}

export function validateCompetence(competence: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence)) {
    throw new Error("Competência inválida. Use o formato AAAA-MM.");
  }
}

export function dateOnlyToUtc(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Data inválida.");
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Data inválida.");
  }
  return date;
}

export function addMonths(competence: string, count: number): string {
  validateCompetence(competence);
  const [yearPart, monthPart] = competence.split("-");
  const date = new Date(Date.UTC(Number(yearPart), Number(monthPart) - 1 + count, 1));
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
}

export function monthStart(competence: string): Date {
  validateCompetence(competence);
  return dateOnlyToUtc(competence + "-01");
}

export function monthEnd(competence: string): Date {
  validateCompetence(competence);
  const [yearPart, monthPart] = competence.split("-");
  return dateOnlyToUtc(dayForCompetence(competence, new Date(Date.UTC(Number(yearPart), Number(monthPart), 0)).getUTCDate()));
}

export function dateInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

export function isFutureDate(value: string, timezone: string, now = new Date()): boolean {
  return value > dateInTimezone(now, timezone);
}
