"use client";

import { useState, type FormEvent } from "react";
import { Plus, Repeat2 } from "lucide-react";
import { ApiClientError } from "@saldo/api-client";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { ExpenseFundingSelect } from "@/components/finance/expense-funding-select";
import {
  useCreateExpenseRule,
  useCreateIncomeSource,
  useRules,
} from "@/features/recurrences/hooks";
import { expenseFundingLabel } from "@/lib/finance/expense-funding";
import { formatMoney, moneyInputToDecimal } from "@/lib/utils";

type RuleEntry = {
  id: string;
  name: string;
  amount: string;
  category: string;
  day: number;
  fundingLabel?: string;
};

type RuleKind = "INCOME" | "EXPENSE";

function RuleDialog({
  kind,
  open,
  onOpenChange,
  incomeSources,
}: {
  kind: RuleKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  incomeSources: { id: string; name: string; amount: string }[];
}) {
  const incomeMutation = useCreateIncomeSource();
  const expenseMutation = useCreateExpenseRule();
  const mutation = kind === "INCOME" ? incomeMutation : expenseMutation;
  const [name, setName] = useState("");
  const [category, setCategory] = useState(kind === "INCOME" ? "Salário" : "Moradia");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("5");
  const [fundingChoice, setFundingChoice] = useState("SHARED");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const common = {
        name: name.trim(),
        category: category.trim(),
        amount: moneyInputToDecimal(amount),
      };
      if (kind === "INCOME")
        await incomeMutation.mutateAsync({ ...common, expectedDay: Number(day) });
      else
        await expenseMutation.mutateAsync({
          ...common,
          dueDay: Number(day),
          fundingType: fundingChoice === "SHARED" ? "SHARED" : "INCOME_SOURCE",
          ...(fundingChoice === "SHARED" ? {} : { fundingSourceId: fundingChoice }),
        });
      setName("");
      setAmount("");
      setFundingChoice("SHARED");
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof ApiClientError ? cause.message : "Confira os dados e tente novamente.",
      );
    }
  }

  const income = kind === "INCOME";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={income ? "Nova receita recorrente" : "Nova conta recorrente"}
      description={
        income
          ? "Cadastre uma fonte por pessoa para separar salários, como Augusto e Alessandra."
          : "A regra cria a conta mensal e mantém a origem do dinheiro nos próximos meses."
      }
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Nome
          <Input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={income ? "Salário do Augusto" : "Salário da babá"}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium">
            Categoria
            <Input
              required
              maxLength={40}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Valor mensal
            <Input
              required
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
        </div>
        {!income ? (
          <ExpenseFundingSelect
            value={fundingChoice}
            sources={incomeSources}
            onValueChange={setFundingChoice}
          />
        ) : null}
        <label className="block space-y-1.5 text-sm font-medium">
          Dia esperado
          <input
            type="number"
            min={1}
            max={31}
            required
            value={day}
            onChange={(event) => setDay(event.target.value)}
            className="flex h-10 w-full rounded-md border bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Em meses mais curtos, o dia é ajustado para o último dia do mês.
          </span>
        </label>
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Salvando…" : "Criar recorrência"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function RecurrencesPage() {
  const [dialogKind, setDialogKind] = useState<RuleKind | null>(null);
  const rules = useRules();
  return (
    <section>
      <PageHeader
        eyebrow="Planejamento mensal"
        title="Recorrências"
        description="Cadastre receitas e contas que se repetem. O sistema gera uma ocorrência por competência, sem duplicar lançamentos."
        actions={
          <>
            <Button variant="outline" onClick={() => setDialogKind("INCOME")}>
              <Plus className="size-4" aria-hidden="true" />
              Nova receita
            </Button>
            <Button onClick={() => setDialogKind("EXPENSE")}>
              <Plus className="size-4" aria-hidden="true" />
              Nova conta
            </Button>
          </>
        }
      />
      {rules.isError ? (
        <Alert variant="destructive" className="mb-4">
          Não foi possível carregar suas regras recorrentes.
        </Alert>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {[
          {
            kind: "INCOME" as const,
            title: "Receitas recorrentes",
            entries: (rules.data?.incomes ?? []).map((entry): RuleEntry => ({
              id: entry.id,
              name: entry.name,
              amount: entry.amount,
              category: entry.category,
              day: entry.expectedDay,
            })),
          },
          {
            kind: "EXPENSE" as const,
            title: "Contas recorrentes",
            entries: (rules.data?.expenses ?? []).map((entry): RuleEntry => ({
              id: entry.id,
              name: entry.name,
              amount: entry.amount,
              category: entry.category,
              day: entry.dueDay,
              fundingLabel: expenseFundingLabel(entry.fundingType, entry.fundingSourceName),
            })),
          },
        ].map((group) => (
          <Card key={group.kind} className="overflow-hidden">
            <div className="flex items-center justify-between border-b p-4 sm:px-5">
              <div>
                <h2 className="text-sm font-semibold">{group.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {group.entries.length} regra(s) ativa(s)
                </p>
              </div>
              <Repeat2 className="size-4 text-primary" aria-hidden="true" />
            </div>
            {rules.isPending ? (
              <div className="space-y-3 p-5">
                <div className="h-12 animate-pulse rounded bg-muted" />
                <div className="h-12 animate-pulse rounded bg-muted" />
              </div>
            ) : group.entries.length === 0 ? (
              <EmptyState
                title="Sem recorrências"
                description="Cadastre uma regra para gerar esse lançamento automaticamente a cada mês."
              />
            ) : (
              <ul className="divide-y">
                {group.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{entry.name}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {entry.category} · dia {entry.day}
                      </span>
                      {entry.fundingLabel ? (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Sai de {entry.fundingLabel}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="text-sm font-semibold">{formatMoney(entry.amount)}</span>
                      <Badge variant="success">Ativa</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
      <RuleDialog
        key={dialogKind ?? "closed"}
        kind={dialogKind ?? "INCOME"}
        open={dialogKind !== null}
        incomeSources={rules.data?.incomes.filter((source) => source.active) ?? []}
        onOpenChange={(open) => {
          if (!open) setDialogKind(null);
        }}
      />
    </section>
  );
}
