"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, LockKeyhole, Plus } from "lucide-react";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { useSession, useCreateWorkspace } from "@/features/workspaces/hooks";
import { useMonthSummary } from "@/features/dashboard/hooks";
import { useCloseMonth, useReopenMonth } from "@/features/history/hooks";
import { useWorkspaceContext } from "@/providers/app-providers";
import { currentCompetence, formatMoney, moneyInputToDecimal } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

export default function SettingsPage() {
  const router = useRouter();
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const summary = useMonthSummary();
  const closeMonth = useCloseMonth();
  const reopenMonth = useReopenMonth();
  const createWorkspace = useCreateWorkspace();
  const [confirmPending, setConfirmPending] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0,00");
  const [openingBalanceStartDate, setOpeningBalanceStartDate] = useState(
    `${currentCompetence()}-01`,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const isClosed = summary.data?.monthStatus === "CLOSED";
  const hasPending = (summary.data?.openOccurrences ?? 0) > 0;
  const isFuture = month > currentCompetence();

  async function handleClose() {
    setActionError(null);
    setActionSuccess(null);
    try {
      await closeMonth.mutateAsync(confirmPending);
      setActionSuccess(
        "Competência fechada. O saldo realizado foi guardado para a conciliação dos próximos meses.",
      );
    } catch (cause) {
      setActionError(
        cause instanceof ApiClientError
          ? cause.message
          : "Não foi possível fechar esta competência.",
      );
    }
  }

  async function handleReopen() {
    setActionError(null);
    setActionSuccess(null);
    try {
      const result = await reopenMonth.mutateAsync(reopenReason.trim());
      setActionSuccess(
        `Competência reaberta. ${result.affectedMonths.length} fechamento(s) precisam ser confirmados novamente.`,
      );
      setReopenReason("");
    } catch (cause) {
      setActionError(
        cause instanceof ApiClientError
          ? cause.message
          : "Não foi possível reabrir esta competência.",
      );
    }
  }

  async function handleWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    try {
      const created = await createWorkspace.mutateAsync({
        name: workspaceName.trim(),
        openingBalance: moneyInputToDecimal(openingBalance, true),
        startDate: openingBalanceStartDate,
      });
      router.push(workspaceHref(created.id, "dashboard", month));
      router.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiClientError
          ? cause.message
          : "Não foi possível criar o espaço financeiro.",
      );
    }
  }

  return (
    <section>
      <PageHeader
        eyebrow="Espaço privado"
        title="Configurações"
        description="Gerencie espaços financeiros e acompanhe o estado da competência selecionada."
      />
      {actionError ? (
        <Alert variant="destructive" className="mb-4">
          {actionError}
        </Alert>
      ) : null}
      {actionSuccess ? <Alert className="mb-4">{actionSuccess}</Alert> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b p-4 sm:px-5">
            <span className="flex size-9 items-center justify-center rounded-md bg-accent text-primary">
              <LockKeyhole className="size-4" aria-hidden="true" />
            </span>
            <span>
              <h2 className="text-sm font-semibold">Fechamento mensal</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Competência {month}</p>
            </span>
            <Badge className="ml-auto" variant={isClosed ? "outline" : "success"}>
              {isClosed ? "Fechado" : "Aberto"}
            </Badge>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Disponível realizado</p>
                <p className="mt-1.5 text-lg font-semibold">
                  {formatMoney(summary.data?.availableNow)}
                </p>
              </div>
              <div className="rounded-md bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Lançamentos em aberto</p>
                <p className="mt-1.5 text-lg font-semibold">
                  {summary.data?.openOccurrences ?? "—"}
                </p>
              </div>
            </div>
            {summary.isPending ? <div className="h-9 animate-pulse rounded bg-muted" /> : null}
            {isClosed ? (
              <>
                <p className="text-sm leading-6 text-muted-foreground">
                  O fechamento mantém o saldo realizado e bloqueia alterações nesta competência.
                  Reabrir também invalida fechamentos posteriores.
                </p>
                <label className="block space-y-1.5 text-sm font-medium">
                  Motivo para reabrir
                  <Input
                    value={reopenReason}
                    onChange={(event) => setReopenReason(event.target.value)}
                    maxLength={240}
                    placeholder="Ex.: corrigir pagamento registrado no mês anterior"
                  />
                </label>
                <Button
                  variant="outline"
                  onClick={() => void handleReopen()}
                  disabled={reopenMonth.isPending || reopenReason.trim().length < 2}
                >
                  {reopenMonth.isPending ? "Reabrindo…" : "Reabrir competência"}
                </Button>
              </>
            ) : (
              <>
                {hasPending ? (
                  <label className="flex items-start gap-2 rounded-md border p-3 text-sm leading-5">
                    <input
                      type="checkbox"
                      checked={confirmPending}
                      onChange={(event) => setConfirmPending(event.target.checked)}
                      className="mt-1 accent-primary"
                    />
                    <span>
                      Confirmo que o fechamento será feito com {summary.data?.openOccurrences}{" "}
                      lançamento(s) ainda em aberto.
                    </span>
                  </label>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Todos os lançamentos previstos foram concluídos nesta competência.
                  </p>
                )}
                {isFuture ? (
                  <Alert variant="destructive">Não é possível fechar uma competência futura.</Alert>
                ) : null}
                <Button
                  onClick={() => void handleClose()}
                  disabled={
                    closeMonth.isPending ||
                    summary.isPending ||
                    isFuture ||
                    (hasPending && !confirmPending)
                  }
                >
                  {closeMonth.isPending ? "Fechando…" : "Fechar competência"}
                </Button>
              </>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b p-4 sm:px-5">
              <Building2 className="size-4 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold">Seus espaços</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Dados isolados por espaço.</p>
              </div>
            </div>
            {session.isPending ? (
              <div className="space-y-3 p-4">
                <div className="h-10 animate-pulse rounded bg-muted" />
              </div>
            ) : (
              <ul className="divide-y">
                {(session.data?.workspaces ?? []).map((workspace) => (
                  <li
                    key={workspace.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{workspace.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {workspace.role === "OWNER"
                          ? "Proprietário"
                          : workspace.role === "EDITOR"
                            ? "Editor"
                            : "Leitor"}{" "}
                        · {workspace.timezone}
                      </span>
                    </span>
                    {workspace.id === workspaceId ? (
                      <Badge variant="success">Atual</Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(workspaceHref(workspace.id, "dashboard", month))}
                      >
                        Abrir
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Criar espaço financeiro</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Para dividir as finanças da casa, prefira um único espaço (por exemplo, Casa) e
              cadastre o salário de cada pessoa em Receitas. As contas podem ser ligadas ao salário
              de Augusto, ao de Alessandra ou ao saldo compartilhado. A visão consolidada apenas
              soma espaços separados; ela não move dinheiro entre eles.
            </p>
            <form onSubmit={(event) => void handleWorkspace(event)} className="mt-4 space-y-3">
              <label className="block space-y-1.5 text-sm font-medium">
                Nome
                <Input
                  required
                  maxLength={80}
                  value={workspaceName}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  placeholder="Ex.: Casa"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Saldo inicial
                <Input
                  inputMode="decimal"
                  required
                  value={openingBalance}
                  onChange={(event) => setOpeningBalance(event.target.value)}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Data desse saldo
                <Input
                  type="date"
                  required
                  value={openingBalanceStartDate}
                  onChange={(event) => setOpeningBalanceStartDate(event.target.value)}
                />
                <span className="block text-xs font-normal leading-5 text-muted-foreground">
                  Para carregar meses anteriores, informe o saldo que existia antes do primeiro mês
                  importado.
                </span>
              </label>
              <Button
                type="submit"
                variant="outline"
                className="w-full"
                disabled={createWorkspace.isPending}
              >
                <Plus className="size-4" aria-hidden="true" />
                {createWorkspace.isPending ? "Criando…" : "Criar espaço"}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </section>
  );
}
