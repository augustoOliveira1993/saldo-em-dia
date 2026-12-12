"use client";

import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { competenceLabel, currentCompetence } from "@/lib/utils";

const MONTHS_BEFORE_CURRENT = 13;
const MONTHS_AFTER_CURRENT = 2;
const monthNameFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  timeZone: "UTC",
});

function isCompetence(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function shiftMonth(value: string, offset: number): string {
  const [yearPart, monthPart] = value.split("-");
  const absoluteMonth = Number(yearPart) * 12 + Number(monthPart) - 1 + offset;
  const year = Math.floor(absoluteMonth / 12);
  const month = (((absoluteMonth % 12) + 12) % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

function monthOptions(currentMonth: string): string[] {
  return Array.from({ length: MONTHS_BEFORE_CURRENT + MONTHS_AFTER_CURRENT + 1 }, (_, index) =>
    shiftMonth(currentMonth, index - MONTHS_BEFORE_CURRENT),
  );
}

function monthName(year: number, month: number): string {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, 1);
  date.setUTCHours(0, 0, 0, 0);
  return monthNameFormatter.format(date);
}

function compactCompetenceLabel(value: string): string {
  const [yearPart, monthPart] = value.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, 1);
  date.setUTCHours(0, 0, 0, 0);
  const monthName = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    timeZone: "UTC",
  })
    .format(date)
    .replace(/\.$/, "");
  return `${monthName} ${String(year).slice(-2)}`;
}

function titleCase(value: string): string {
  return value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1);
}

export function MonthCompetencePicker({
  value,
  onValueChange,
}: {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const currentMonth = currentCompetence();
  const selectedMonth = isCompetence(value) ? value : currentMonth;
  const regularOptions = monthOptions(currentMonth);
  const selectedIsOutsideRange = !regularOptions.includes(selectedMonth);
  const availableMonths = selectedIsOutsideRange
    ? [...regularOptions, selectedMonth].sort()
    : regularOptions;
  const years = Array.from(new Set(availableMonths.map((month) => Number(month.slice(0, 4)))));
  const selectedYear = Number(selectedMonth.slice(0, 4));
  const currentYear = Number(currentMonth.slice(0, 4));
  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(currentYear);
  const activeYear = years.includes(displayYear)
    ? displayYear
    : years.includes(selectedYear)
      ? selectedYear
      : currentYear;
  const yearIndex = years.indexOf(activeYear);
  const selectedLabel = titleCase(competenceLabel(selectedMonth));
  const startMonth = availableMonths[0] ?? currentMonth;
  const endMonth = availableMonths.at(-1) ?? currentMonth;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setDisplayYear(years.includes(selectedYear) ? selectedYear : currentYear);
    setOpen(nextOpen);
  }

  function chooseMonth(nextMonth: string) {
    if (nextMonth !== selectedMonth) onValueChange(nextMonth);
    setOpen(false);
  }

  function moveYear(direction: -1 | 1) {
    const nextYear = years[yearIndex + direction];
    if (nextYear !== undefined) setDisplayYear(nextYear);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Escolher competência"
      description="Selecione o mês que deseja consultar. A tela será mantida enquanto os lançamentos do período são preparados."
      className="max-w-md"
      trigger={
        <Button
          variant="outline"
          className="w-[146px] px-2.5 max-[380px]:w-[108px] sm:w-[164px] lg:w-[188px]"
          aria-label={`Selecionar competência: ${competenceLabel(selectedMonth)}`}
        >
          <CalendarDays
            className="size-4 shrink-0 text-muted-foreground max-[380px]:hidden"
            aria-hidden="true"
          />
          <span className="hidden min-w-0 flex-1 truncate text-left max-[380px]:inline sm:hidden">
            {compactCompetenceLabel(selectedMonth)}
          </span>
          <span className="min-w-0 flex-1 truncate text-left max-[380px]:hidden sm:hidden">
            {titleCase(competenceLabel(selectedMonth))}
          </span>
          <span className="hidden min-w-0 flex-1 truncate text-left sm:inline">
            {competenceLabel(selectedMonth)}
          </span>
          <ChevronDown
            className="ml-auto size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </Button>
      }
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            disabled={selectedMonth === currentMonth}
            onClick={() => chooseMonth(currentMonth)}
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            Mês atual
          </Button>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Competência selecionada</p>
            <p className="truncate text-sm font-semibold">{selectedLabel}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ano anterior"
              disabled={yearIndex <= 0}
              onClick={() => moveYear(-1)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <p
              aria-live="polite"
              className="min-w-12 text-center text-base font-semibold tabular-nums"
            >
              {activeYear}
            </p>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Próximo ano"
              disabled={yearIndex < 0 || yearIndex >= years.length - 1}
              onClick={() => moveYear(1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div role="group" aria-label={`Meses de ${activeYear}`} className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, index) => {
            const month = index + 1;
            const monthValue = `${activeYear}-${String(month).padStart(2, "0")}`;
            const available = availableMonths.includes(monthValue);
            const selected = selectedMonth === monthValue;
            const isCurrent = currentMonth === monthValue;
            const label = monthName(activeYear, month);

            return (
              <button
                key={monthValue}
                type="button"
                aria-label={`${label} de ${activeYear}${selected ? ", selecionada" : ""}${isCurrent ? ", mês atual" : ""}${available ? "" : ", indisponível"}`}
                aria-pressed={selected}
                disabled={!available}
                onClick={() => chooseMonth(monthValue)}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-35 ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                    : isCurrent
                      ? "border-primary/40 bg-accent text-accent-foreground hover:bg-accent/70"
                      : "bg-card text-foreground hover:bg-muted"
                }`}
              >
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span>{label}</span>
                  {selected ? <Check className="size-3 shrink-0" aria-hidden="true" /> : null}
                </span>
                <span className="h-3 text-[10px] font-normal leading-3">
                  {isCurrent ? "Atual" : selected ? "Selecionado" : ""}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs leading-5 text-muted-foreground">
          {selectedIsOutsideRange
            ? `Período disponível: ${competenceLabel(regularOptions[0] ?? currentMonth)} a ${competenceLabel(regularOptions.at(-1) ?? currentMonth)}. A competência aberta também fica acessível.`
            : `Período disponível: ${competenceLabel(startMonth)} a ${competenceLabel(endMonth)}.`}
        </p>
      </div>
    </Dialog>
  );
}
