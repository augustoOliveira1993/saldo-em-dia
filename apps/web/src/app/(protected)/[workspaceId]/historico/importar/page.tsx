"use client";

import { useState, type ChangeEvent } from "react";
import Link from "next/link";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useImportHistorical } from "@/features/occurrences/hooks";
import { useIncomeSources } from "@/features/recurrences/hooks";
import { PageHeader } from "@/components/layout/page-header";
import { formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";
import type { HistoricalSpreadsheetRow } from "@/lib/finance/historical-spreadsheet";

type FundingChoice = "SHARED" | "UNSPECIFIED" | `SOURCE:${string}`;

function sourceMatch(name: string, hint: "AUGUSTO" | "ALESSANDRA") {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes(hint.toLowerCase());
}

function rowKey(row: HistoricalSpreadsheetRow): string {
  return `${row.sourceSheet}!${row.sourceCell}`;
}

function defaultFundingChoice(
  row: HistoricalSpreadsheetRow,
  sources: Array<{ id: string; name: string }>,
): FundingChoice {
  if (!row.fundingHint) return "SHARED";
  const source = sources.find((item) => sourceMatch(item.name, row.fundingHint!));
  return source ? `SOURCE:${source.id}` : "UNSPECIFIED";
}

export default function HistoricalImportPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const sources = useIncomeSources();
  const importMutation = useImportHistorical();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<HistoricalSpreadsheetRow[]>([]);
  const [fundingOverrides, setFundingOverrides] = useState<Record<string, FundingChoice>>({});
  const [incomeReceived, setIncomeReceived] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError(null);
    setResult(null);
    setRows([]);
    setFileName(file.name);
    setParsing(true);
    try {
      if (!file.name.toLocaleLowerCase("pt-BR").endsWith(".xlsx")) {
        throw new Error("Selecione um arquivo .xlsx.");
      }
      if (file.size > 10 * 1024 * 1024) throw new Error("O arquivo deve ter até 10 MB.");
      const { parseHistoricalSpreadsheet } = await import("@/lib/finance/historical-spreadsheet");
      setRows(parseHistoricalSpreadsheet(await file.arrayBuffer()));
    } catch (cause) {
      setFileName("");
      setError(cause instanceof Error ? cause.message : "Não foi possível ler a planilha.");
    } finally {
      setParsing(false);
    }
  }

  function fundingChoice(row: HistoricalSpreadsheetRow): FundingChoice {
    return fundingOverrides[rowKey(row)] ?? defaultFundingChoice(row, sources.data ?? []);
  }

  async function importRows() {
    setError(null);
    try {
      const payloadRows = rows.map((row) => {
        if (row.kind === "INCOME") {
          return {
            sourceSheet: row.sourceSheet,
            sourceCell: row.sourceCell,
            competence: row.competence,
            kind: row.kind,
            description: row.description,
            category: row.category,
            amount: row.amount,
            expectedDate: row.expectedDate,
            settledAmount: incomeReceived ? row.amount : "0.00",
            settledOn: incomeReceived ? row.expectedDate : null,
          };
        }
        const choice = fundingChoice(row);
        const sourceId = choice.startsWith("SOURCE:") ? choice.slice(7) : undefined;
        return {
          sourceSheet: row.sourceSheet,
          sourceCell: row.sourceCell,
          competence: row.competence,
          kind: row.kind,
          description: row.description,
          category: row.category,
          amount: row.amount,
          expectedDate: row.expectedDate,
          settledAmount: row.settledAmount,
          settledOn: row.settledOn,
          ...(choice === "UNSPECIFIED"
            ? {}
            : {
                fundingType: choice === "SHARED" ? "SHARED" as const : "INCOME_SOURCE" as const,
                ...(sourceId ? { fundingSourceId: sourceId } : {}),
              }),
        };
      });
      const imported = await importMutation.mutateAsync({ sourceFileName: fileName, rows: payloadRows });
      setResult(imported);
    } catch (cause) {
      setError(
        cause instanceof ApiClientError ? cause.message : "Não foi possível importar os lançamentos.",
      );
    }
  }

  const paidCount = rows.filter((row) =>
    row.kind === "EXPENSE" ? row.settledOn !== null : incomeReceived,
  ).length;
  const missingIncomeSources = rows.some(
    (row) => row.kind === "EXPENSE" && row.fundingHint && fundingChoice(row) === "UNSPECIFIED",
  );

  return (
    <section>
      <PageHeader
        eyebrow="Histórico financeiro"
        title="Importar planilha"
        description="Carregue as abas mensais para fazer a primeira carga do espaço da casa."
        actions={
          <Button asChild variant="outline">
            <Link href={workspaceHref(workspaceId, "historico", month)}>Voltar ao histórico</Link>
          </Button>
        }
      />

      {error ? <Alert variant="destructive" className="mb-4">{error}</Alert> : null}
      {result ? (
        <Alert className="mb-4">
          Importação concluída: {result.created} lançamentos criados e {result.skipped} já existentes
          ignorados.
        </Alert>
      ) : null}

      <Card className="mb-4 space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold">Selecionar arquivo</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Este importador reconhece as abas julho, agosto, setembro, outubro e novembro de 2026
            deste modelo. O arquivo é lido no navegador; só os lançamentos revisados são enviados.
          </p>
        </div>
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(event) => void selectFile(event)}
          aria-label="Escolher planilha Excel"
          className="block w-full text-sm file:mr-3 file:min-h-10 file:rounded-md file:border file:bg-card file:px-3 file:text-sm file:font-medium"
        />
        {parsing ? <p className="text-xs text-muted-foreground">Lendo abas e preparando prévia…</p> : null}
        {fileName && rows.length ? (
          <p className="text-xs text-muted-foreground">
            {fileName} · {rows.length} lançamentos · {paidCount} marcados como pagos/recebidos ·{" "}
            {rows.length - paidCount} pendentes/previstos
          </p>
        ) : null}
      </Card>

      {rows.length ? (
        <>
          <Alert className="mb-4">
            A planilha não tem dias de recebimento/pagamento. Para manter os totais mensais, o último
            dia de cada mês será usado como data de referência. O saldo inicial precisa ser o saldo
            real antes de 01/07/2026; informe essa data ao criar o espaço.
          </Alert>

          <Card className="mb-4 p-4 sm:p-5">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={incomeReceived}
                onChange={(event) => setIncomeReceived(event.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Marcar os salários históricos como recebidos no último dia de cada mês.
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  Desmarcado, eles entram como receitas previstas, sem alterar o saldo realizado.
                </span>
              </span>
            </label>
          </Card>

          {missingIncomeSources ? (
            <Alert variant="destructive" className="mb-4">
              Algumas despesas citam Augusto ou Alessandra, mas não encontrei a fonte de salário
              correspondente. Cadastre essas receitas ou escolha uma origem na prévia antes de importar.
            </Alert>
          ) : null}

          {sources.isError ? (
            <Alert variant="destructive" className="mb-4">
              Não foi possível carregar os salários para classificar as contas.
            </Alert>
          ) : null}

          <Card className="mb-4 overflow-hidden">
            <div className="border-b p-4 sm:px-5">
              <h2 className="text-sm font-semibold">Revisar lançamentos</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                “OK” vira pago; célula vazia vira pendente. Contas sem pessoa no nome são sugeridas
                como saldo compartilhado; revise a origem abaixo.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Mês</th>
                    <th className="px-3 py-2.5 font-medium">Tipo</th>
                    <th className="px-3 py-2.5 font-medium">Descrição</th>
                    <th className="px-3 py-2.5 text-right font-medium">Valor</th>
                    <th className="px-3 py-2.5 font-medium">Situação</th>
                    <th className="px-3 py-2.5 font-medium">Origem</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row) => {
                    const choice = fundingChoice(row);
                    return (
                      <tr key={`${row.sourceSheet}:${row.sourceCell}`}>
                        <td className="whitespace-nowrap px-3 py-2.5">{row.competence}</td>
                        <td className="px-3 py-2.5">{row.kind === "INCOME" ? "Receita" : "Conta"}</td>
                        <td className="max-w-[260px] truncate px-3 py-2.5" title={row.description}>
                          {row.description}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium">
                          {formatMoney(row.amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {row.kind === "INCOME"
                            ? incomeReceived ? "Recebido (referência mês)" : "Previsto"
                            : row.settledOn ? "Pago (CHECK OK)" : "Pendente (sem OK)"}
                        </td>
                        <td className="px-3 py-2.5">
                          {row.kind === "INCOME" ? (
                            "Receita do mês"
                          ) : (
                            <Select
                              value={choice}
                              onValueChange={(value) =>
                                setFundingOverrides((current) => ({
                                  ...current,
                                  [rowKey(row)]: value as FundingChoice,
                                }))
                              }
                            >
                              <SelectTrigger
                                className="h-9 min-w-[200px] text-xs"
                                aria-label={`Origem da conta ${row.description} de ${row.competence}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="SHARED">Saldo compartilhado</SelectItem>
                                <SelectItem value="UNSPECIFIED">Sem classificação</SelectItem>
                                {(sources.data ?? []).map((source) => (
                                  <SelectItem key={source.id} value={`SOURCE:${source.id}`}>
                                    Salário: {source.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button asChild variant="outline">
              <Link href={workspaceHref(workspaceId, "historico", month)}>Cancelar</Link>
            </Button>
            <Button
              disabled={parsing || importMutation.isPending || sources.isPending || rows.length === 0}
              onClick={() => void importRows()}
            >
              {importMutation.isPending ? "Importando…" : `Importar ${rows.length} lançamentos`}
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
