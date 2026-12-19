"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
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
import { useWorkspaceContext } from "@/providers/app-providers";
import { currentCompetence, moneyInputToDecimal } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

export default function SettingsPage() {
  const router = useRouter();
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const createWorkspace = useCreateWorkspace();
  const [workspaceName, setWorkspaceName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0,00");
  const [openingBalanceStartDate, setOpeningBalanceStartDate] = useState(
    `${currentCompetence()}-01`,
  );
  const [actionError, setActionError] = useState<string | null>(null);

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
        description="Gerencie seus espaços financeiros."
      />
      {actionError ? (
        <Alert variant="destructive" className="mb-4">
          {actionError}
        </Alert>
      ) : null}
      <div className="grid items-start gap-4 xl:grid-cols-2">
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
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
            <div className="flex items-center gap-3">
              <LockKeyhole className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold">Fechamento do mês</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Confira o mês e guarde o saldo realizado.
                </p>
              </div>
            </div>
            <Button asChild variant="outline">
              <Link href={workspaceHref(workspaceId, "fechamento", month)}>Abrir fechamento</Link>
            </Button>
          </Card>
        </div>
        <Card className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Criar espaço financeiro</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Para dividir as finanças da casa, prefira um único espaço (por exemplo, Casa) e cadastre
            o salário de cada pessoa em Receitas. As contas podem ser ligadas ao salário de Augusto,
            ao de Alessandra ou ao saldo compartilhado. A visão consolidada apenas soma espaços
            separados; ela não move dinheiro entre eles.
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
    </section>
  );
}
