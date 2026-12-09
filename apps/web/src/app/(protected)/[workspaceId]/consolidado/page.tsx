"use client";

import Link from "next/link";
import { Layers3, Wallet } from "lucide-react";
import { useConsolidatedSummary } from "@/features/dashboard/hooks";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { competenceLabel, formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { useWorkspaceContext } from "@/providers/app-providers";

export default function ConsolidatedPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const summary = useConsolidatedSummary();

  return (
    <section>
      <PageHeader
        eyebrow="Todos os espaços"
        title="Visão consolidada"
        description="Compare o resultado de somar os espaços financeiros aos quais você tem acesso."
        actions={
          <Button asChild variant="outline">
            <Link href={workspaceHref(workspaceId, "dashboard", month)}>Voltar ao espaço</Link>
          </Button>
        }
      />

      {summary.isError ? (
        <Alert variant="destructive" className="mb-5">
          Não foi possível carregar a soma dos espaços. Tente novamente.
        </Alert>
      ) : null}

      <div className="mb-5 flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
        <Layers3 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Este saldo soma apenas o dinheiro já registrado como disponível; receitas e contas
          previstas não entram aqui. A soma não transfere dinheiro. Se o mesmo saldo foi anotado em
          mais de um espaço, ele será contado mais de uma vez.
        </p>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Saldo disponível somado</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Competência {summary.data ? competenceLabel(summary.data.competence) : "selecionada"}
            </p>
          </div>
          <span className="flex size-9 items-center justify-center rounded-md bg-accent text-primary">
            <Wallet className="size-4" aria-hidden="true" />
          </span>
        </div>
        {summary.isPending ? (
          <div className="mt-4 h-9 w-48 animate-pulse rounded bg-muted" />
        ) : (
          <p className="mt-3 text-3xl font-semibold tracking-tight">
            {formatMoney(summary.data?.totals.availableNow)}
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Não inclui salários esperados nem contas ainda não pagas.
        </p>
      </Card>

      <Card className="mt-5 overflow-hidden">
        <div className="border-b p-4 sm:px-5">
          <h2 className="text-sm font-semibold">Detalhamento por espaço</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.data?.workspaces.length ?? 0} espaços incluídos nesta competência.
          </p>
        </div>
        {summary.isPending ? (
          <div className="space-y-3 p-5">
            {[1, 2].map((row) => (
              <div key={row} className="h-16 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : (summary.data?.workspaces.length ?? 0) === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            Não há espaços financeiros disponíveis para esta conta.
          </p>
        ) : (
          <ul className="divide-y">
            {summary.data?.workspaces.map((workspace) => (
              <li key={workspace.workspaceId} className="grid gap-3 p-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-3 xl:items-center">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{workspace.workspaceName}</p>
                  <Link
                    href={workspaceHref(workspace.workspaceId, "dashboard", month)}
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Abrir espaço
                  </Link>
                </div>
                <WorkspaceAmount label="Saldo disponível" amount={workspace.availableNow} />
                <p className="text-[11px] text-muted-foreground">
                  Referência: {formatDate(workspace.asOf)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

function WorkspaceAmount({ label, amount }: { label: string; amount: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium">{formatMoney(amount)}</p>
    </div>
  );
}
