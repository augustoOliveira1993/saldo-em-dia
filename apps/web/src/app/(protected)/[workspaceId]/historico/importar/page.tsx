"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CircleCheck, FileUp, Save } from "lucide-react";
import type { HistoricalImportResult, HistoricalImportRow } from "@saldo/contracts";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StepList } from "@/components/ui/step-list";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { useImportHistorical } from "@/features/occurrences/hooks";
import { useIncomeSources } from "@/features/recurrences/hooks";
import { useSession } from "@/features/workspaces/hooks";
import type { HistoricalSpreadsheetRow } from "@/lib/finance/historical-spreadsheet";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { cn, competenceLabel, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

type FundingChoice = "SHARED" | "UNSPECIFIED" | `SOURCE:${string}`;
type SourceOption = { id: string; name: string };

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const LAST_IMPORTED_MONTH = "2026-11";

function normalized(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function rowKey(row: HistoricalSpreadsheetRow): string {
  return `${row.sourceSheet}!${row.sourceCell}`;
}

function defaultFundingChoice(
  row: HistoricalSpreadsheetRow,
  sources: SourceOption[],
): FundingChoice {
  const { fundingHint } = row;
  if (!fundingHint) return "SHARED";
  const source = sources.find((item) => normalized(item.name).includes(normalized(fundingHint)));
  return source ? `SOURCE:${source.id}` : "UNSPECIFIED";
}

function toImportRow(
  spreadsheetRow: HistoricalSpreadsheetRow,
  choice: FundingChoice,
  incomeReceived: boolean,
): HistoricalImportRow {
  const { sourceSheet, sourceCell, competence, kind, description, category } = spreadsheetRow;
  const { amount, expectedDate, settledAmount, settledOn } = spreadsheetRow;
  const row = {
    sourceSheet,
    sourceCell,
    competence,
    kind,
    description,
    category,
    amount,
    expectedDate,
    settledAmount,
    settledOn,
  };
  if (row.kind === "INCOME") {
    return {
      ...row,
      settledAmount: incomeReceived ? row.amount : "0.00",
      settledOn: incomeReceived ? row.expectedDate : null,
    };
  }
  if (choice === "UNSPECIFIED") return row;
  if (choice === "SHARED") return { ...row, fundingType: "SHARED" };
  return {
    ...row,
    fundingType: "INCOME_SOURCE",
    fundingSourceId: choice.slice("SOURCE:".length),
  };
}

export default function HistoricalImportPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const [file, setFile] = useState<{ name: string; rows: HistoricalSpreadsheetRow[] } | null>(null);
  const [result, setResult] = useState<HistoricalImportResult | null>(null);
  const workspace = session.data?.workspaces.find((item) => item.id === workspaceId);
  const step = result ? 3 : file ? 2 : 1;

  return (
    <section>
      <PageHeader
        eyebrow="Histórico financeiro"
        title="Importar planilha"
        description={`Traga os meses anteriores para o espaço${workspace ? ` ${workspace.name}` : " financeiro"}.`}
        actions={
          <Button asChild variant="outline" size="lg">
            <Link href={workspaceHref(workspaceId, "historico", month)}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Voltar ao histórico
            </Link>
          </Button>
        }
      />
      {workspace?.role === "VIEWER" ? (
        <Alert>
          <strong>Somente leitura.</strong> Seu perfil pode consultar este espaço, mas não importar
          lançamentos.
        </Alert>
      ) : (
        <div className="space-y-5">
          <StepList
            steps={["Escolher arquivo", "Revisar lançamentos", "Concluir"]}
            current={step}
          />
          {result ? (
            <ImportResult
              result={result}
              historyHref={workspaceHref(workspaceId, "historico", LAST_IMPORTED_MONTH)}
              onRestart={() => {
                setResult(null);
                setFile(null);
              }}
            />
          ) : file ? (
            <ReviewStep file={file} onBack={() => setFile(null)} onImported={setResult} />
          ) : (
            <FileStep onParsed={setFile} />
          )}
        </div>
      )}
    </section>
  );
}

function FileStep({
  onParsed,
}: {
  onParsed: (file: { name: string; rows: HistoricalSpreadsheetRow[] }) => void;
}) {
  const [parsing, setParsing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function parse(file: File | undefined) {
    if (!file || parsing) return;
    setError(null);
    setParsing(true);
    try {
      if (!file.name.toLocaleLowerCase("pt-BR").endsWith(".xlsx")) {
        throw new Error("Escolha um arquivo .xlsx.");
      }
      if (file.size > MAX_FILE_BYTES) throw new Error("O arquivo deve ter até 10 MB.");
      const { parseHistoricalSpreadsheet } = await import("@/lib/finance/historical-spreadsheet");
      onParsed({ name: file.name, rows: parseHistoricalSpreadsheet(await file.arrayBuffer()) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível ler a planilha.");
    } finally {
      setParsing(false);
    }
  }

  function drop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void parse(event.dataTransfer.files[0]);
  }

  return (
    <>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <Card className="p-4 sm:p-5">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-input px-5 py-12 text-center focus-within:ring-2 focus-within:ring-ring",
            dragging ? "border-primary bg-accent" : "bg-muted/30 hover:bg-muted/60",
          )}
        >
          <FileUp className="size-8 text-primary" aria-hidden="true" />
          <span className="text-base font-semibold">
            {parsing ? "Lendo a planilha…" : "Solte a planilha aqui ou escolha um arquivo"}
          </span>
          <span className="max-w-md text-sm leading-6 text-muted-foreground">
            Arquivo .xlsx de até 10 MB, com as abas de julho a novembro de 2026. A leitura acontece
            no seu navegador; só o que você revisar é enviado.
          </span>
          <span className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
            Escolher arquivo
          </span>
          <input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-label="Escolher planilha Excel"
            disabled={parsing}
            className="sr-only"
            onChange={(event) => {
              const [file] = event.currentTarget.files ?? [];
              event.currentTarget.value = "";
              void parse(file);
            }}
          />
        </label>
      </Card>
    </>
  );
}

function ReviewStep({
  file,
  onBack,
  onImported,
}: {
  file: { name: string; rows: HistoricalSpreadsheetRow[] };
  onBack: () => void;
  onImported: (result: HistoricalImportResult) => void;
}) {
  const sources = useIncomeSources();
  const importMutation = useImportHistorical();
  const [overrides, setOverrides] = useState<Record<string, FundingChoice>>({});
  const [incomeReceived, setIncomeReceived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { rows } = file;
  const options = sources.data ?? [];
  const choiceOf = (row: HistoricalSpreadsheetRow) =>
    overrides[rowKey(row)] ?? defaultFundingChoice(row, options);
  const doneCount = rows.filter((row) =>
    row.kind === "EXPENSE" ? row.settledOn !== null : incomeReceived,
  ).length;
  const missingSources = [
    ...new Set(
      rows
        .filter((row) => row.kind === "EXPENSE" && choiceOf(row) === "UNSPECIFIED")
        .flatMap((row) =>
          row.fundingHint ? [row.fundingHint[0]! + row.fundingHint.slice(1).toLowerCase()] : [],
        ),
    ),
  ];

  async function importRows() {
    setError(null);
    try {
      onImported(
        await importMutation.mutateAsync({
          sourceFileName: file.name,
          rows: rows.map((row) => toImportRow(row, choiceOf(row), incomeReceived)),
        }),
      );
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        A planilha não traz o dia de cada pagamento. Vamos usar o último dia do mês como referência.
        O saldo inicial do espaço precisa ser o de antes de 01/07/2026.
      </div>
      {sources.isError ? (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          Não foi possível carregar os salários para ligar as contas.
          <Button variant="outline" size="sm" onClick={() => void sources.refetch()}>
            Tentar novamente
          </Button>
        </Alert>
      ) : sources.data && missingSources.length > 0 ? (
        <Alert variant="destructive">
          Há contas de {missingSources.join(" e ")} sem um salário correspondente. Cadastre a
          receita em Recorrências ou escolha a origem abaixo.
        </Alert>
      ) : null}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 sm:px-5">
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold">{file.name}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {rows.length} lançamentos · {doneCount} pagos ou recebidos · {rows.length - doneCount}{" "}
              em aberto
            </p>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={incomeReceived}
              onChange={(event) => setIncomeReceived(event.target.checked)}
              className="size-5 shrink-0 accent-primary"
            />
            Marcar salários como recebidos
          </label>
        </div>
        <TableWrap>
          <Table className="min-w-[760px]">
            <caption className="sr-only">Lançamentos da planilha</caption>
            <thead>
              <tr className="border-y bg-muted/40">
                <TableHead>Lançamento</TableHead>
                <TableHead>Mês</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Sai de</TableHead>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)} className="border-b last:border-0">
                  <th scope="row" className="px-4 py-2 text-left font-semibold">
                    {row.description}
                  </th>
                  <TableCell className="whitespace-nowrap py-2">
                    {competenceLabel(row.competence)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2 text-right">
                    {formatMoney(row.amount)}
                  </TableCell>
                  <TableCell className="py-2">
                    <RowStatus row={row} incomeReceived={incomeReceived} />
                  </TableCell>
                  <TableCell className="py-2">
                    {row.kind === "INCOME" ? (
                      <span className="text-muted-foreground">Receita do mês</span>
                    ) : (
                      <Select
                        value={choiceOf(row)}
                        onValueChange={(value) =>
                          setOverrides((current) => ({
                            ...current,
                            [rowKey(row)]: value as FundingChoice,
                          }))
                        }
                      >
                        <SelectTrigger
                          aria-label={`Origem de ${row.description}, ${competenceLabel(row.competence)}`}
                          className={cn(
                            "h-11 w-full",
                            choiceOf(row) === "UNSPECIFIED" && "ring-1 ring-amber-500",
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SHARED">Saldo compartilhado</SelectItem>
                          <SelectItem value="UNSPECIFIED">Sem origem definida</SelectItem>
                          {options.map((source) => (
                            <SelectItem key={source.id} value={`SOURCE:${source.id}`}>
                              {source.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" size="lg" onClick={onBack} disabled={importMutation.isPending}>
          Trocar arquivo
        </Button>
        <Button
          size="lg"
          disabled={importMutation.isPending || !sources.data}
          onClick={() => void importRows()}
        >
          <Save className="size-4" aria-hidden="true" />
          {importMutation.isPending ? "Importando…" : `Importar ${rows.length} lançamentos`}
        </Button>
      </div>
    </div>
  );
}

function RowStatus({
  row,
  incomeReceived,
}: {
  row: HistoricalSpreadsheetRow;
  incomeReceived: boolean;
}) {
  if (row.kind === "INCOME") {
    return incomeReceived ? <Badge variant="success">Recebido</Badge> : <Badge>Previsto</Badge>;
  }
  return row.settledOn ? <Badge variant="success">Pago</Badge> : <Badge>Pendente</Badge>;
}

function ImportResult({
  result,
  historyHref,
  onRestart,
}: {
  result: HistoricalImportResult;
  historyHref: string;
  onRestart: () => void;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 px-5 py-14 text-center">
      <CircleCheck className="size-10 text-primary" aria-hidden="true" />
      <div role="status">
        <h2 className="text-xl font-semibold tracking-tight">
          {result.created === 1
            ? "1 lançamento importado"
            : `${result.created} lançamentos importados`}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {result.skipped === 0
            ? "Nenhum já existia. "
            : result.skipped === 1
              ? "1 já existia e foi ignorado. "
              : `${result.skipped} já existiam e foram ignorados. `}
          Se você importar o mesmo arquivo de novo, os repetidos são ignorados.
        </p>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild size="lg">
          <Link href={historyHref}>Ver histórico</Link>
        </Button>
        <Button variant="outline" size="lg" onClick={onRestart}>
          Importar outra planilha
        </Button>
      </div>
    </Card>
  );
}
