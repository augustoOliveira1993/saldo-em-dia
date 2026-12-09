import { read, utils } from "xlsx";

export interface HistoricalSpreadsheetRow {
  sourceSheet: string;
  sourceCell: string;
  competence: string;
  kind: "INCOME" | "EXPENSE";
  description: string;
  category: string | null;
  amount: string;
  expectedDate: string;
  settledAmount: string;
  settledOn: string | null;
  fundingHint: "AUGUSTO" | "ALESSANDRA" | null;
}

const months = [
  { sheet: "julho", competence: "2026-07" },
  { sheet: "agosto", competence: "2026-08" },
  { sheet: "Setembro", competence: "2026-09" },
  { sheet: "Outubro", competence: "2026-10" },
  { sheet: "Novembro", competence: "2026-11" },
] as const;

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

function money(value: unknown, sheetName: string, cell: string): string {
  let normalized: string;
  if (typeof value === "number" && Number.isFinite(value)) {
    normalized = String(value);
  } else if (typeof value === "string") {
    const raw = value.trim().replace(/R\$\s?/i, "").replace(/\s/g, "");
    normalized = /,/.test(raw)
      ? raw.includes(".")
        ? raw.replace(/\./g, "").replace(",", ".")
        : raw.replace(",", ".")
      : raw;
  } else {
    throw new Error(`Valor ausente ou inválido em ${sheetName}!${cell}.`);
  }
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) throw new Error(`Valor inválido em ${sheetName}!${cell}.`);
  return `${match[1]}.${(match[2] ?? "").padEnd(2, "0") || "00"}`;
}

function monthEnd(competence: string): string {
  const [year, month] = competence.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  return `${competence}-${String(lastDay).padStart(2, "0")}`;
}

type WorkbookSheet = ReturnType<typeof read>["Sheets"][string];

function cellValue(sheet: WorkbookSheet, address: string): unknown {
  return sheet[address]?.v;
}

function cellText(sheet: WorkbookSheet, address: string): string {
  const value = cellValue(sheet, address);
  return typeof value === "string" ? value.trim() : "";
}

function expenseFundingHint(description: string): HistoricalSpreadsheetRow["fundingHint"] {
  const label = normalize(description);
  if (label.includes("augusto")) return "AUGUSTO";
  if (label.includes("alessandra") || label === "baba") return "ALESSANDRA";
  return null;
}

export function parseHistoricalSpreadsheet(data: ArrayBuffer): HistoricalSpreadsheetRow[] {
  const workbook = read(data, { type: "array", cellFormula: true, cellText: true });
  const sheetByName = new Map(
    workbook.SheetNames.map((name) => [normalize(name), workbook.Sheets[name]]),
  );
  const database = sheetByName.get("database");
  if (!database) throw new Error("A aba Database não foi encontrada.");

  const rows: HistoricalSpreadsheetRow[] = [];
  for (const month of months) {
    const sheet = sheetByName.get(normalize(month.sheet));
    if (!sheet) throw new Error(`A aba ${month.sheet} não foi encontrada.`);
    const expectedDate = monthEnd(month.competence);
    const range = sheet["!ref"];
    if (!range) throw new Error(`A aba ${month.sheet} está vazia.`);
    const bounds = utils.decode_range(range);
    const incomeRows: HistoricalSpreadsheetRow[] = [];

    for (let row = bounds.s.r; row <= bounds.e.r; row += 1) {
      const rowNumber = row + 1;
      const label = cellText(sheet, `A${rowNumber}`);
      if (!label) continue;
      const normalizedLabel = normalize(label);
      const amountCell = sheet[`B${rowNumber}`];
      const amountValue = amountCell?.v;
      if (
        amountValue !== undefined &&
        amountValue !== null &&
        typeof amountValue !== "string" &&
        !normalizedLabel.includes("total") &&
        !normalizedLabel.startsWith("salario") &&
        normalizedLabel !== "conta"
      ) {
        const amount = money(amountValue, month.sheet, `B${rowNumber}`);
        const checked = normalize(cellText(sheet, `C${rowNumber}`)) === "ok";
        rows.push({
          sourceSheet: month.sheet,
          sourceCell: `B${rowNumber}`,
          competence: month.competence,
          kind: "EXPENSE",
          description: label,
          category: normalizedLabel.includes("cartao") ? "Cartão" : "Histórico",
          amount,
          expectedDate,
          settledAmount: checked ? amount : "0.00",
          settledOn: checked ? expectedDate : null,
          fundingHint: expenseFundingHint(label),
        });
      }

      if (normalizedLabel.startsWith("salario") && !normalizedLabel.includes("total")) {
        const incomeCell = sheet[`C${rowNumber}`]?.v ?? amountValue;
        if (incomeCell === undefined || incomeCell === null) continue;
        incomeRows.push({
          sourceSheet: month.sheet,
          sourceCell: sheet[`C${rowNumber}`]?.v !== undefined ? `C${rowNumber}` : `B${rowNumber}`,
          competence: month.competence,
          kind: "INCOME",
          description: label,
          category: "Salário histórico",
          amount: money(incomeCell, month.sheet, `C${rowNumber}`),
          expectedDate,
          settledAmount: "0.00",
          settledOn: null,
          fundingHint: null,
        });
      }
    }

    if (incomeRows.length === 0) {
      const formula = sheet["C12"]?.f ?? "";
      const totalIncome = database["B6"]?.v;
      if (!/database!\$?b\$?6/i.test(formula) || totalIncome === undefined) {
        throw new Error(`Não foi possível identificar a receita da aba ${month.sheet}.`);
      }
      incomeRows.push({
        sourceSheet: month.sheet,
        sourceCell: "C12",
        competence: month.competence,
        kind: "INCOME",
        description: "Receita familiar consolidada (planilha)",
        category: "Salário histórico",
        amount: money(totalIncome, "Database", "B6"),
        expectedDate,
        settledAmount: "0.00",
        settledOn: null,
        fundingHint: null,
      });
    }
    rows.push(...incomeRows);
  }

  if (rows.length === 0) throw new Error("Nenhum lançamento histórico foi encontrado.");
  return rows.sort((left, right) =>
    left.competence.localeCompare(right.competence) ||
    left.kind.localeCompare(right.kind) ||
    left.sourceCell.localeCompare(right.sourceCell),
  );
}

export function setHistoricalIncomeReceived(
  rows: HistoricalSpreadsheetRow[],
  received: boolean,
): HistoricalSpreadsheetRow[] {
  return rows.map((row) =>
    row.kind === "INCOME"
      ? {
          ...row,
          settledAmount: received ? row.amount : "0.00",
          settledOn: received ? row.expectedDate : null,
        }
      : row,
  );
}
