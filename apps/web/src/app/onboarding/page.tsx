"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, ShieldCheck } from "lucide-react";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCreateWorkspace } from "@/features/workspaces/hooks";
import { currentCompetence, moneyInputToDecimal } from "@/lib/utils";
import { QueryProvider } from "@/providers/query-provider";

export default function OnboardingPage() {
  return (
    <QueryProvider>
      <OnboardingForm />
    </QueryProvider>
  );
}

function OnboardingForm() {
  const router = useRouter();
  const createWorkspace = useCreateWorkspace();
  const [name, setName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0,00");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const workspace = await createWorkspace.mutateAsync({
        name: name.trim(),
        openingBalance: moneyInputToDecimal(openingBalance, true),
        startDate: `${currentCompetence()}-01`,
      });
      router.replace(`/${workspace.id}/dashboard`);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof ApiClientError
          ? cause.message
          : "Não foi possível criar seu espaço. Confira os dados e tente novamente.",
      );
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold">Saldo em Dia</span>
        </div>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          Primeiro passo
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Crie seu espaço financeiro</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Dê um nome para organizar suas contas e informe o saldo disponível no início da
          competência atual.
        </p>
        {error ? (
          <Alert variant="destructive" className="mt-5">
            {error}
          </Alert>
        ) : null}
        <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            Nome do espaço
            <Input
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Minhas finanças"
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Saldo de abertura
            <Input
              required
              inputMode="decimal"
              value={openingBalance}
              onChange={(event) => setOpeningBalance(event.target.value)}
            />
            <span className="block text-xs font-normal text-muted-foreground">
              Pode ser zero ou negativo. Esse valor será usado na previsão mensal.
            </span>
          </label>
          <Button type="submit" className="w-full" disabled={createWorkspace.isPending}>
            <Plus className="size-4" aria-hidden="true" />
            {createWorkspace.isPending ? "Criando espaço…" : "Criar espaço"}
          </Button>
        </form>
        <div className="mt-5 flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-3 text-xs leading-5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>Seu espaço é privado. Nenhuma movimentação bancária é realizada pela aplicação.</p>
        </div>
      </Card>
    </main>
  );
}
