"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableCell, TableHead, TableWrap } from "@/components/ui/table";
import { useAnnualExpenseIncreases } from "@/features/analytics/hooks";
import { competenceLabel, formatMoney } from "@/lib/utils";

/** `competences` em ordem crescente. */
export function ExpenseIncreases({ competences }: { competences: string[] }) {
  const [chosenBase, setChosenBase] = useState("");
  const [chosenTarget, setChosenTarget] = useState("");
  const target = competences.includes(chosenTarget) ? chosenTarget : (competences.at(-1) ?? "");
  const earlier = competences.filter((competence) => competence < target);
  const base = earlier.includes(chosenBase) ? chosenBase : (earlier.at(-1) ?? "");
  const comparison = useAnnualExpenseIncreases(base || null, target || null);
  const increases = comparison.data ?? [];
  const selects = [
    {
      label: "Mês base",
      value: base,
      onChange: setChosenBase,
      isDisabled: (competence: string) => competence >= target,
    },
    {
      label: "Comparar com",
      value: target,
      onChange: setChosenTarget,
      isDisabled: (competence: string) => competence <= base,
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 p-4 sm:px-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-base font-semibold">Contas que aumentaram</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Compara o valor previsto das contas recorrentes em dois meses.
          </p>
        </div>
        {base ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {selects.map((select) => (
              <label key={select.label} className="grid gap-1.5 text-sm font-medium">
                {select.label}
                <Select value={select.value} onValueChange={select.onChange}>
                  <SelectTrigger aria-label={select.label} className="h-11 w-full sm:w-52">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {competences.map((competence) => (
                      <SelectItem
                        key={competence}
                        value={competence}
                        disabled={select.isDisabled(competence)}
                      >
                        {competenceLabel(competence)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ))}
          </div>
        ) : null}
      </div>
      <div className="border-t">
        {!base ? (
          <p className="p-4 text-sm text-muted-foreground sm:px-5">
            Este ano tem só um mês neste espaço. A comparação aparece a partir do segundo.
          </p>
        ) : comparison.isError ? (
          <Alert
            variant="destructive"
            className="m-4 flex flex-wrap items-center justify-between gap-3"
          >
            Não foi possível comparar os meses selecionados.
            <Button variant="outline" size="sm" onClick={() => void comparison.refetch()}>
              Tentar novamente
            </Button>
          </Alert>
        ) : comparison.isPending ? (
          <p role="status" className="p-4 text-sm text-muted-foreground sm:px-5">
            Comparando os meses selecionados…
          </p>
        ) : increases.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground sm:px-5">
            Nenhuma conta recorrente aumentou entre estes meses.
          </p>
        ) : (
          <TableWrap>
            <Table className="min-w-[620px]">
              <caption className="sr-only">Contas que aumentaram</caption>
              <thead>
                <tr className="border-b bg-muted/40">
                  <TableHead>Conta</TableHead>
                  <TableHead className="text-right">{competenceLabel(base)}</TableHead>
                  <TableHead className="text-right">{competenceLabel(target)}</TableHead>
                  <TableHead className="text-right">Aumento</TableHead>
                  <TableHead className="text-right">Variação</TableHead>
                </tr>
              </thead>
              <tbody>
                {increases.map((increase) => (
                  <tr key={increase.expenseRuleId} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-3 text-left font-semibold">
                      {increase.description}
                      {increase.category ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {increase.category}
                        </span>
                      ) : null}
                    </th>
                    <TableCell className="whitespace-nowrap text-right">
                      {formatMoney(increase.previousAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {formatMoney(increase.currentAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-semibold">
                      {formatMoney(increase.increaseAmount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-semibold text-amber-800">
                      +
                      {increase.increasePercent.toLocaleString("pt-BR", {
                        maximumFractionDigits: 1,
                      })}
                      %
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>
    </Card>
  );
}
