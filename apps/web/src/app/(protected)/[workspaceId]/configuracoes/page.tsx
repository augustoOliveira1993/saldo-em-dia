"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, LockKeyhole, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCreateWorkspace, useSession } from "@/features/workspaces/hooks";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { currentCompetence, moneyInputToDecimal } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";
import { workspaceRoleLabel } from "@/lib/workspace-role";
import { useWorkspaceContext } from "@/providers/app-providers";

const ROLES = [
  ["OWNER", "planeja, registra, fecha e reabre meses"],
  ["EDITOR", "planeja e registra movimentações"],
  ["VIEWER", "apenas consulta"],
] as const;

export default function SettingsPage() {
  const { workspaceId, month } = useWorkspaceContext();
  const session = useSession();
  const [creating, setCreating] = useState(false);
  const workspaces = session.data?.workspaces ?? [];
  const current = workspaces.find((workspace) => workspace.id === workspaceId);

  return (
    <section>
      <PageHeader
        eyebrow="Espaço privado"
        title="Configurações"
        description="Seus espaços e as preferências de cada um."
      />
      <div className="space-y-4">
        {session.isError ? (
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível carregar seus espaços.
            <Button variant="outline" size="sm" onClick={() => void session.refetch()}>
              Tentar novamente
            </Button>
          </Alert>
        ) : null}
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
            <div>
              <h2 className="text-base font-semibold">Seus espaços</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Os dados de um espaço não aparecem nos outros.
              </p>
            </div>
            <Button variant="outline" size="lg" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Criar espaço
            </Button>
          </div>
          {session.isPending ? (
            <div className="m-4 h-12 animate-pulse rounded bg-muted" />
          ) : (
            <ul aria-label="Seus espaços" className="divide-y border-t">
              {workspaces.map((workspace) => (
                <li
                  key={workspace.id}
                  className="flex min-h-16 items-center gap-3.5 px-4 py-2.5 sm:px-5"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                    <Building2 className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold">
                      {workspace.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {workspaceRoleLabel[workspace.role]}
                    </span>
                  </span>
                  {workspace.id === workspaceId ? (
                    <Badge variant="success">Atual</Badge>
                  ) : (
                    <Button asChild variant="outline" size="lg">
                      <Link
                        href={workspaceHref(workspace.id, "dashboard", month)}
                        aria-label={`Abrir ${workspace.name}`}
                      >
                        Abrir
                      </Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="grid gap-4 xl:grid-cols-2">
          {current ? (
            <Card className="p-4 sm:p-5">
              <h2 className="break-words text-base font-semibold">
                Preferências de {current.name}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Fixas nesta versão.</p>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  ["Moeda", "Real (BRL)"],
                  ["Fuso horário", current.timezone.replaceAll("_", " ")],
                  ["Seu papel", workspaceRoleLabel[current.role]],
                ].map(([term, value]) => (
                  <div key={term} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{term}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
          <Card className="p-4 sm:p-5">
            <h2 className="text-base font-semibold">Papéis de acesso</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              O que cada pessoa pode fazer no espaço.
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              {ROLES.map(([role, description]) => (
                <div key={role} className="flex gap-3">
                  <dt className="w-24 shrink-0 font-semibold">{workspaceRoleLabel[role]}</dt>
                  <dd className="text-muted-foreground">{description}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <p className="flex items-center gap-3 text-sm">
            <LockKeyhole className="size-4 shrink-0 text-primary" aria-hidden="true" />
            Para encerrar um mês e levar o saldo adiante, use a tela de fechamento.
          </p>
          <Button asChild variant="outline" size="lg">
            <Link href={workspaceHref(workspaceId, "fechamento", month)}>Abrir fechamento</Link>
          </Button>
        </Card>
      </div>
      {creating ? <CreateWorkspaceDialog onClose={() => setCreating(false)} /> : null}
    </section>
  );
}

function CreateWorkspaceDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { month } = useWorkspaceContext();
  const createWorkspace = useCreateWorkspace();
  const [name, setName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0,00");
  const [startDate, setStartDate] = useState(`${currentCompetence()}-01`);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const created = await createWorkspace.mutateAsync({
        name: name.trim(),
        openingBalance: moneyInputToDecimal(openingBalance, true),
        startDate,
      });
      router.push(workspaceHref(created.id, "dashboard", month));
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Criar espaço financeiro"
      description="Use um espaço separado só quando o orçamento for outro."
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <Alert>
          Para dividir as contas da casa, um único espaço com o salário de cada pessoa costuma
          funcionar melhor.
        </Alert>
        <label className="block space-y-1.5 text-sm font-medium">
          Nome
          <Input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Casa"
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Saldo inicial
          <Input
            required
            inputMode="decimal"
            value={openingBalance}
            onChange={(event) => setOpeningBalance(event.target.value)}
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Pode ser zero ou negativo.
          </span>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          Data desse saldo
          <Input
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <span className="block text-xs font-normal leading-5 text-muted-foreground">
            Vai importar meses anteriores? Use o saldo de antes do primeiro mês importado.
          </span>
        </label>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={createWorkspace.isPending}>
            <Plus className="size-4" aria-hidden="true" />
            {createWorkspace.isPending ? "Criando…" : "Criar espaço"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
