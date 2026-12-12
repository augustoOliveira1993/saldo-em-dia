"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { OccurrenceKind } from "@saldo/contracts";
import { CreateOccurrenceDialog } from "@/components/finance/create-occurrence-dialog";
import { OccurrenceTable } from "@/components/finance/occurrence-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

export function OccurrenceListPage({ kind }: { kind: OccurrenceKind }) {
  const [open, setOpen] = useState(false);
  const isIncome = kind === "INCOME";
  return (
    <section>
      <PageHeader
        eyebrow={isIncome ? "Entradas previstas" : "Compromissos do mês"}
        title={isIncome ? "Receitas" : "Contas"}
        description={
          isIncome
            ? "Acompanhe o que está previsto para entrar e registre recebimentos parciais ou totais."
            : "Organize os pagamentos do mês e registre cada saída quando ela acontecer."
        }
        actions={
          <Tooltip
            content={
              isIncome
                ? "Inclua uma receita que vale apenas nesta competência."
                : "Inclua uma conta que vale apenas nesta competência."
            }
          >
            <Button type="button" onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {isIncome ? "Nova receita" : "Nova conta"}
            </Button>
          </Tooltip>
        }
      />
      <OccurrenceTable
        kind={kind}
        title={isIncome ? "Receitas da competência" : "Contas da competência"}
      />
      <CreateOccurrenceDialog kind={kind} open={open} onOpenChange={setOpen} />
    </section>
  );
}
