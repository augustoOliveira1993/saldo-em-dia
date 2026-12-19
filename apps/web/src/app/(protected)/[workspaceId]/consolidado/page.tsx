"use client";

import Link from "next/link";
import { Layers3 } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConsolidatedSummary } from "@/features/dashboard/hooks";
import { useSession } from "@/features/workspaces/hooks";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { workspaceRoleLabel } from "@/lib/workspace-role";
import { useWorkspaceContext } from "@/providers/app-providers";

// A partir do quarto espaço, o trecho fica neutro; o nome e o valor estão sempre na lista.
const COLORS = ["bg-primary", "bg-[#b26a12]", "bg-[#2a78d6]"];
const OTHER_COLOR = "bg-muted-foreground/50";

export default function ConsolidatedPage() {
  const { month } = useWorkspaceContext();
  const summary = useConsolidatedSummary();
  const session = useSession();
  const workspaces = summary.data?.workspaces ?? [];
  // Não existe fatia negativa: com algum saldo abaixo de zero, a barra enganaria.
  const showShares =
    workspaces.length > 1 &&
    workspaces.every((workspace) => !workspace.availableNow.startsWith("-")) &&
    workspaces.some((workspace) => Number(workspace.availableNow) > 0);

  return (
    <section>
      <PageHeader
        eyebrow="Todos os espaços"
        title="Visão consolidada"
        description="A soma do dinheiro disponível nos espaços a que você tem acesso."
      />
      <div className="space-y-4">
        {summary.isError ? (
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível carregar a soma dos espaços.
            <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>
              Tentar novamente
            </Button>
          </Alert>
        ) : summary.isPending ? (
          <div>
            <span className="sr-only">Carregando os espaços</span>
            <div className="h-80 animate-pulse rounded-lg border bg-card" />
          </div>
        ) : (
          <Card className="overflow-hidden">
            <div className="space-y-4 p-4 sm:p-6">
              <div>
                <p className="text-sm text-muted-foreground">Disponível somado</p>
                <p
                  className={cn(
                    "text-4xl font-semibold tracking-tight",
                    summary.data.totals.availableNow.startsWith("-") && "text-destructive",
                  )}
                >
                  {formatMoney(summary.data.totals.availableNow)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Não inclui salários a receber nem contas a pagar.
                </p>
              </div>
              {showShares ? (
                <div className="flex h-3.5 gap-0.5" aria-hidden="true">
                  {workspaces.map((workspace, index) =>
                    Number(workspace.availableNow) > 0 ? (
                      <span
                        key={workspace.workspaceId}
                        className={cn("rounded", COLORS[index] ?? OTHER_COLOR)}
                        style={{ flex: Number(workspace.availableNow) }}
                      />
                    ) : null,
                  )}
                </div>
              ) : null}
            </div>
            {workspaces.length === 0 ? (
              <EmptyState
                title="Nenhum espaço disponível"
                description="Esta conta ainda não participa de um espaço financeiro."
              />
            ) : (
              <ul aria-label="Saldo por espaço" className="divide-y border-t">
                {workspaces.map((workspace, index) => {
                  const role = session.data?.workspaces.find(
                    (item) => item.id === workspace.workspaceId,
                  )?.role;
                  const action = role === "VIEWER" ? "Consultar" : "Abrir";
                  return (
                    <li
                      key={workspace.workspaceId}
                      className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6"
                    >
                      {showShares ? (
                        <span
                          aria-hidden="true"
                          className={cn("size-3 shrink-0 rounded-sm", COLORS[index] ?? OTHER_COLOR)}
                        />
                      ) : null}
                      <span className="min-w-0 flex-1 basis-40">
                        <span className="block break-words text-sm font-semibold">
                          {workspace.workspaceName}
                        </span>
                        <span className="block text-xs leading-5 text-muted-foreground">
                          {role ? `${workspaceRoleLabel[role]} · ` : ""}saldo de{" "}
                          {formatDate(workspace.asOf)}
                        </span>
                      </span>
                      <span className="whitespace-nowrap text-base font-semibold">
                        {formatMoney(workspace.availableNow)}
                      </span>
                      <Button asChild variant="outline" size="lg" className="ml-auto min-w-24">
                        <Link
                          href={workspaceHref(workspace.workspaceId, "dashboard", month)}
                          aria-label={`${action} ${workspace.workspaceName}`}
                        >
                          {action}
                        </Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        )}
        <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          <Layers3 className="mt-1 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>A soma não move dinheiro.</strong> Se o mesmo saldo foi anotado em mais de um
            espaço, ele conta mais de uma vez.
          </p>
        </div>
      </div>
    </section>
  );
}
