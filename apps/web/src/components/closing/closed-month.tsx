"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import type { MonthSummary } from "@saldo/contracts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { competenceLabel, formatMoney } from "@/lib/utils";

export function ClosedMonth({
  summary,
  canManage,
  pending,
  onReopen,
}: {
  summary: MonthSummary;
  canManage: boolean;
  pending: boolean;
  onReopen: (reason: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onReopen(reason.trim());
  }

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <span className="flex size-11 items-center justify-center rounded-md bg-accent text-primary">
          <LockKeyhole className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">
          O mês de {competenceLabel(summary.competence)} está fechado
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          O saldo realizado foi guardado e é o ponto de partida do mês seguinte.
          {summary.openOccurrences > 0
            ? " O que ficou em aberto continua no mês de origem, sem virar uma dívida nova."
            : ""}
        </p>
        <dl className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 border-t pt-4">
          <dt className="text-sm text-muted-foreground">Saldo levado adiante</dt>
          <dd className="text-2xl font-semibold tracking-tight text-primary">
            {formatMoney(summary.availableNow)}
          </dd>
        </dl>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold">Precisa corrigir algo?</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {canManage
            ? "Reabrir libera as alterações. Este mês e os seguintes que já foram fechados precisarão de um novo fechamento."
            : "Somente o proprietário do espaço pode reabrir o mês."}
        </p>
        {!canManage ? null : asking ? (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              Motivo para reabrir
              <Input
                autoFocus
                required
                minLength={2}
                maxLength={240}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ex.: corrigir pagamento registrado no mês errado"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="lg" disabled={pending || reason.trim().length < 2}>
                {pending ? "Reabrindo…" : "Confirmar reabertura"}
              </Button>
              <Button type="button" variant="ghost" size="lg" onClick={() => setAsking(false)}>
                Voltar
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="outline" size="lg" className="mt-4" onClick={() => setAsking(true)}>
            <LockKeyholeOpen className="size-4" aria-hidden="true" />
            Reabrir o mês
          </Button>
        )}
      </Card>
    </div>
  );
}
