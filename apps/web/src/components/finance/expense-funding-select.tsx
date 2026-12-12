"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMoney } from "@/lib/utils";

interface IncomeSourceOption {
  id: string;
  name: string;
  amount: string;
}

export function ExpenseFundingSelect({
  value,
  sources,
  onValueChange,
  keepCurrentLabel,
  allowUnspecified = false,
}: {
  value: string;
  sources: IncomeSourceOption[];
  onValueChange: (value: string) => void;
  keepCurrentLabel?: string;
  allowUnspecified?: boolean;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      Sai de
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger aria-label="Origem do dinheiro" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {keepCurrentLabel ? (
            <SelectItem value="KEEP_CURRENT">{keepCurrentLabel}</SelectItem>
          ) : null}
          <SelectItem value="SHARED">Saldo compartilhado</SelectItem>
          {allowUnspecified ? (
            <SelectItem value="UNSPECIFIED">Sem origem definida</SelectItem>
          ) : null}
          {sources.map((source) => (
            <SelectItem key={source.id} value={source.id}>
              {source.name} · {formatMoney(source.amount)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="block text-xs font-normal text-muted-foreground">
        Cadastre os salários como receitas recorrentes para vê-los aqui. Use o saldo compartilhado
        para contas pagas com o que sobrou.
      </span>
    </label>
  );
}
