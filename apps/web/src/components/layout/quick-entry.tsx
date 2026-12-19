"use client";

import { useRef, useState } from "react";
import { CreditCard, Plus, WalletCards } from "lucide-react";
import type { OccurrenceKind } from "@saldo/contracts";
import { CreateOccurrenceDialog } from "@/components/finance/create-occurrence-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useWorkspaceContext } from "@/providers/app-providers";
import { competenceLabel } from "@/lib/utils";

export function QuickEntry({
  workspaceName,
  variant,
}: {
  workspaceName: string;
  variant: "bar" | "button";
}) {
  const { month } = useWorkspaceContext();
  const [choosing, setChoosing] = useState(false);
  const [kind, setKind] = useState<OccurrenceKind | null>(null);
  const chosenKind = useRef<OccurrenceKind | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function choose(nextKind: OccurrenceKind) {
    chosenKind.current = nextKind;
    setChoosing(false);
  }

  // Abre o formulário só depois que a escolha fecha, para o foco não voltar ao botão.
  function openChosenForm(event: Event) {
    if (!chosenKind.current) return;
    event.preventDefault();
    setKind(chosenKind.current);
    chosenKind.current = null;
  }

  function changeFormOpen(open: boolean) {
    if (open) return;
    setKind(null);
    // O formulário não tem gatilho próprio: devolve o foco ao botão que iniciou o fluxo.
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <>
      <Dialog
        open={choosing}
        onOpenChange={setChoosing}
        onCloseAutoFocus={openChosenForm}
        title="Novo lançamento"
        description={`Em ${workspaceName}, na competência de ${competenceLabel(month)}.`}
        trigger={
          variant === "button" ? (
            <Button ref={triggerRef} type="button" size="lg">
              <Plus className="size-4" aria-hidden="true" />
              Novo lançamento
            </Button>
          ) : (
            <button
              ref={triggerRef}
              type="button"
              aria-label="Novo lançamento"
              className="mx-1.5 flex size-[52px] shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Plus className="size-6" aria-hidden="true" />
            </button>
          )
        }
      >
        <div className="grid gap-2">
          <Button
            variant="outline"
            size="lg"
            className="justify-start"
            onClick={() => choose("EXPENSE")}
          >
            <CreditCard className="size-4" aria-hidden="true" />
            Nova conta
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="justify-start"
            onClick={() => choose("INCOME")}
          >
            <WalletCards className="size-4" aria-hidden="true" />
            Nova receita
          </Button>
        </div>
      </Dialog>
      {kind ? <CreateOccurrenceDialog kind={kind} open onOpenChange={changeFormOpen} /> : null}
    </>
  );
}
