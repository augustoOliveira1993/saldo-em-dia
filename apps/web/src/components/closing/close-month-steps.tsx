"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, LockKeyhole } from "lucide-react";
import type { MonthSummary } from "@saldo/contracts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { competenceLabel, currentCompetence, formatMoney } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

function openEntries(count: number): string {
  return count === 1 ? "1 lançamento em aberto" : `${count} lançamentos em aberto`;
}

export function CloseMonthSteps({
  summary,
  canManage,
  pending,
  onClose,
}: {
  summary: MonthSummary;
  canManage: boolean;
  pending: boolean;
  onClose: (confirmPending: boolean) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const { workspaceId, competence: month, openOccurrences, incompleteOccurrences } = summary;
  const label = competenceLabel(month);
  const hasPending = openOccurrences > 0;
  const isFuture = month > currentCompetence();

  return (
    <ol className="space-y-4">
      <Step
        number={1}
        title="Confira o saldo"
        description="Compare com o extrato do seu banco antes de continuar."
      >
        <dl className="space-y-2.5 rounded-md border p-4 text-sm">
          <Amount label="Saldo inicial" value={formatMoney(summary.openingBalance)} />
          <Amount label="Recebido" value={formatMoney(summary.received)} />
          <Amount label="Pago" value={formatMoney(summary.paid)} />
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t pt-3">
            <dt className="font-semibold">Disponível realizado</dt>
            <dd className="text-xl font-semibold tracking-tight">
              {formatMoney(summary.availableNow)}
            </dd>
          </div>
        </dl>
        <Button asChild variant="outline">
          <Link href={workspaceHref(workspaceId, "historico", month)}>Ver movimentações</Link>
        </Button>
      </Step>

      <Step
        number={2}
        title="Resolva o que está em aberto"
        description="Fechar não marca nada como pago ou recebido."
      >
        {hasPending ? (
          <>
            <ul className="divide-y rounded-md border">
              <PendingAmount
                label="A pagar"
                value={summary.toPay}
                action="Abrir contas"
                href={workspaceHref(workspaceId, "contas", month)}
              />
              <PendingAmount
                label="A receber"
                value={summary.toReceive}
                action="Abrir receitas"
                href={workspaceHref(workspaceId, "receitas", month)}
              />
            </ul>
            <p className="text-sm leading-6 text-muted-foreground">
              {openEntries(openOccurrences)}, contando o que ficou pendente em meses anteriores.
              {incompleteOccurrences > 0
                ? ` Desse total, ${incompleteOccurrences} sem valor definido, fora das somas acima.`
                : ""}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Nada em aberto. Está tudo conferido.</p>
        )}
      </Step>

      <Step
        number={3}
        title={`Feche ${label}`}
        description="O mês fica protegido contra alterações. Para corrigir algo depois, é preciso reabrir e informar o motivo."
      >
        {!canManage ? (
          <Alert>Somente o proprietário do espaço pode fechar o mês.</Alert>
        ) : isFuture ? (
          <Alert>Este mês ainda não começou. Você poderá fechá-lo a partir do dia 1º.</Alert>
        ) : (
          <>
            {month === currentCompetence() ? (
              <Alert>
                Este mês ainda não terminou. Se fechar agora, não será possível registrar novos
                lançamentos nele sem reabrir.
              </Alert>
            ) : null}
            {hasPending ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3.5 text-sm leading-5">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span>
                  Confirmo que vou fechar o mês com <strong>{openEntries(openOccurrences)}</strong>.
                </span>
              </label>
            ) : null}
            <Button
              size="lg"
              onClick={() => onClose(hasPending && confirmed)}
              disabled={pending || (hasPending && !confirmed)}
            >
              <LockKeyhole className="size-4" aria-hidden="true" />
              {pending ? "Fechando…" : "Fechar o mês"}
            </Button>
          </>
        )}
      </Step>
    </ol>
  );
}

function Step({
  number,
  title,
  description,
  children,
}: {
  number: number;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Card className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-sm font-semibold text-primary"
          >
            {number}
          </span>
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="mt-4 space-y-4 sm:pl-11">{children}</div>
      </Card>
    </li>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function PendingAmount({
  label,
  value,
  action,
  href,
}: {
  label: string;
  value: string;
  action: string;
  href: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 py-1.5 pl-4 pr-1.5 text-sm">
      <span className="flex-1 font-medium">{label}</span>
      <span className="font-semibold">{formatMoney(value)}</span>
      <Button asChild variant="ghost" size="lg" className="text-primary">
        <Link href={href}>
          {action}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </Button>
    </li>
  );
}
