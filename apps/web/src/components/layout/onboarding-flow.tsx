"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StepList } from "@/components/ui/step-list";
import { useLogout } from "@/features/workspaces/use-logout";
import { useWorkspaceSetup, type SetupRule } from "@/features/workspaces/use-workspace-setup";
import { financeMutationErrorMessage } from "@/lib/finance/mutation-error";
import { competenceLabel, currentCompetence, formatMoney, moneyInputToDecimal } from "@/lib/utils";
import { QueryProvider } from "@/providers/query-provider";

type RuleKind = SetupRule["kind"];
interface RuleDraft {
  key: string;
  name: string;
  amount: string;
  day: string;
}

const STEPS = ["Espaço e saldo", "Receitas", "Contas", "Revisão"];
const RULE_STEPS = {
  2: {
    kind: "INCOME",
    title: "Quem recebe e quanto?",
    description: "Cadastre uma fonte por salário. Elas se repetem todo mês.",
    add: "Adicionar receita",
    placeholder: "Ex.: Salário",
  },
  3: {
    kind: "EXPENSE",
    title: "Quais contas se repetem?",
    description: "Comece pelas principais. Você pode incluir o restante depois.",
    add: "Adicionar conta",
    placeholder: "Ex.: Energia",
  },
} as const;

function newDraft(day: string): RuleDraft {
  return { key: crypto.randomUUID(), name: "", amount: "", day };
}

const isBlank = (draft: RuleDraft) => !draft.name.trim() && !draft.amount.trim();

/** Linhas em branco são ignoradas; valor inválido ou zero vira erro com o nome da linha. */
function toRules(kind: RuleKind, drafts: RuleDraft[]): SetupRule[] {
  return drafts
    .filter((draft) => !isBlank(draft))
    .map((draft) => {
      const name = draft.name.trim();
      if (!name) throw new Error("Dê um nome para cada linha preenchida.");
      let amount: string;
      try {
        amount = moneyInputToDecimal(draft.amount);
      } catch {
        throw new Error(`Informe o valor de ${name}, por exemplo 1.850,00.`);
      }
      if (/^0+\.0+$/.test(amount))
        throw new Error(`O valor de ${name} precisa ser maior que zero.`);
      return { key: draft.key, kind, name, amount, day: Number(draft.day) };
    });
}

export function OnboardingFlow() {
  return (
    <QueryProvider>
      <Onboarding />
    </QueryProvider>
  );
}

function Onboarding() {
  const router = useRouter();
  const logout = useLogout();
  const setup = useWorkspaceSetup();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0,00");
  const [drafts, setDrafts] = useState<Record<RuleKind, RuleDraft[]>>({ INCOME: [], EXPENSE: [] });
  const [error, setError] = useState<string | null>(null);
  const [partialId, setPartialId] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const competence = currentCompetence();
  const monthName = competenceLabel(competence);
  const ruleStep = step === 2 || step === 3 ? RULE_STEPS[step] : null;

  useEffect(() => {
    // Cada etapa troca o conteúdo inteiro; o foco acompanha para quem usa teclado ou leitor.
    if (step > 1) title.current?.focus();
  }, [step]);

  function goTo(next: number) {
    setError(null);
    const kind = next === 2 ? "INCOME" : next === 3 ? "EXPENSE" : null;
    if (kind && drafts[kind].length === 0) {
      setDrafts((current) => ({ ...current, [kind]: [newDraft("5")] }));
    }
    setStep(next);
  }

  function changeDrafts(kind: RuleKind, change: (drafts: RuleDraft[]) => RuleDraft[]) {
    setDrafts((current) => ({ ...current, [kind]: change(current[kind]) }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      if (step === 1) moneyInputToDecimal(openingBalance, true);
      if (ruleStep) toRules(ruleStep.kind, drafts[ruleStep.kind]);
      if (step < 4) {
        goTo(step + 1);
        return;
      }
      const workspaceId = await setup.run({
        name: name.trim(),
        openingBalance: moneyInputToDecimal(openingBalance, true),
        competence,
        rules: [...toRules("INCOME", drafts.INCOME), ...toRules("EXPENSE", drafts.EXPENSE)],
      });
      router.replace(`/${workspaceId}/dashboard`);
      router.refresh();
    } catch (cause) {
      setError(financeMutationErrorMessage(cause));
      setPartialId(setup.partialWorkspaceId());
    }
  }

  const headingProps = {
    ref: title,
    tabIndex: -1,
    className:
      "rounded-sm text-2xl font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  };
  const descriptionClass = "mt-2 text-sm leading-6 text-muted-foreground";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[760px] flex-col gap-7 px-4 py-8 sm:px-5 sm:py-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold">Saldo em Dia</span>
        </div>
        <Button variant="ghost" size="lg" onClick={() => void logout()}>
          Sair
        </Button>
      </div>
      <StepList steps={STEPS} current={step} />
      <Card className="p-5 sm:p-8">
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
          {error ? (
            <Alert variant="destructive">
              {error}
              {partialId ? (
                <span className="mt-1 block">
                  O espaço já foi criado. Tente de novo para incluir o que faltou ou abra-o como
                  está.
                </span>
              ) : null}
            </Alert>
          ) : null}

          {step === 1 ? (
            <>
              <div>
                <h1 {...headingProps}>Crie seu espaço financeiro</h1>
                <p className={descriptionClass}>
                  Um espaço reúne as finanças de uma casa. Os salários de cada pessoa entram no
                  mesmo espaço.
                </p>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                Nome do espaço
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
                Saldo no início de {monthName}
                <Input
                  required
                  inputMode="decimal"
                  value={openingBalance}
                  onChange={(event) => setOpeningBalance(event.target.value)}
                />
                <span className="block text-xs font-normal leading-5 text-muted-foreground">
                  O que havia na conta no dia 1º. Pode ser zero ou negativo.
                </span>
              </label>
            </>
          ) : null}

          {ruleStep ? (
            <>
              <div>
                <h1 {...headingProps}>{ruleStep.title}</h1>
                <p className={descriptionClass}>{ruleStep.description}</p>
              </div>
              <ul className="space-y-4">
                {drafts[ruleStep.kind].map((draft, index) => (
                  <DraftRow
                    key={draft.key}
                    draft={draft}
                    position={index + 1}
                    placeholder={ruleStep.placeholder}
                    onChange={(next) =>
                      changeDrafts(ruleStep.kind, (list) =>
                        list.map((item) => (item.key === next.key ? next : item)),
                      )
                    }
                    onRemove={() =>
                      changeDrafts(ruleStep.kind, (list) =>
                        list.filter((item) => item.key !== draft.key),
                      )
                    }
                  />
                ))}
              </ul>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => changeDrafts(ruleStep.kind, (list) => [...list, newDraft("5")])}
              >
                <Plus className="size-4" aria-hidden="true" />
                {ruleStep.add}
              </Button>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <div>
                <h1 {...headingProps}>Confira seu primeiro mês</h1>
                <p className={descriptionClass}>
                  Vamos criar o espaço “{name.trim()}” e os lançamentos de {monthName}.
                </p>
              </div>
              <dl className="divide-y rounded-lg border px-4 text-sm sm:px-5">
                <ReviewRow
                  term="Saldo inicial"
                  value={formatMoney(moneyInputToDecimal(openingBalance, true))}
                />
                <ReviewRules title="Receitas" rules={toRules("INCOME", drafts.INCOME)} />
                <ReviewRules title="Contas" rules={toRules("EXPENSE", drafts.EXPENSE)} />
              </dl>
              <p className="text-sm leading-6 text-muted-foreground">
                As contas começam saindo do saldo compartilhado. Em Recorrências você define a
                categoria e liga cada uma a um salário.
              </p>
            </>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t pt-5">
            {step > 1 && !partialId ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={setup.isPending}
                onClick={() => goTo(step - 1)}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Voltar
              </Button>
            ) : null}
            {partialId ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={setup.isPending}
                onClick={() => router.replace(`/${partialId}/dashboard`)}
              >
                Abrir como está
              </Button>
            ) : null}
            <span className="flex-1" />
            {ruleStep && drafts[ruleStep.kind].every(isBlank) ? (
              <Button type="button" variant="ghost" size="lg" onClick={() => goTo(step + 1)}>
                Pular por enquanto
              </Button>
            ) : null}
            <Button type="submit" size="lg" disabled={setup.isPending}>
              {step < 4
                ? "Continuar"
                : setup.isPending
                  ? "Criando…"
                  : partialId
                    ? "Tentar novamente"
                    : "Criar espaço e abrir o mês"}
              {step === 4 && !setup.isPending ? (
                <ArrowRight className="size-4" aria-hidden="true" />
              ) : null}
            </Button>
          </div>
        </form>
      </Card>
      <p className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
        Seu espaço é privado. Nenhuma movimentação bancária é realizada.
      </p>
    </main>
  );
}

function DraftRow({
  draft,
  position,
  placeholder,
  onChange,
  onRemove,
}: {
  draft: RuleDraft;
  position: number;
  placeholder: string;
  onChange: (draft: RuleDraft) => void;
  onRemove: () => void;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_76px_44px] items-end gap-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_76px_44px]">
      <label className="col-span-3 block space-y-1.5 text-sm font-medium sm:col-span-1">
        Nome
        <Input
          maxLength={80}
          value={draft.name}
          placeholder={placeholder}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Valor mensal
        <Input
          inputMode="decimal"
          value={draft.amount}
          placeholder="0,00"
          onChange={(event) => onChange({ ...draft, amount: event.target.value })}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Dia
        <Input
          type="number"
          min={1}
          max={31}
          required
          value={draft.day}
          onChange={(event) => onChange({ ...draft, day: event.target.value })}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="w-11"
        aria-label={`Remover ${draft.name.trim() || `linha ${position}`}`}
        onClick={onRemove}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
    </li>
  );
}

function ReviewRow({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="min-w-0 break-words">{term}</dt>
      <dd className="whitespace-nowrap font-semibold">{value}</dd>
    </div>
  );
}

function ReviewRules({ title, rules }: { title: string; rules: SetupRule[] }) {
  if (rules.length === 0) return <ReviewRow term={title} value="Nenhuma por enquanto" />;
  return rules.map((rule) => (
    <ReviewRow
      key={rule.key}
      term={`${rule.name} · todo dia ${rule.day}`}
      value={`${rule.kind === "INCOME" ? "+" : "−"}${formatMoney(rule.amount)}`}
    />
  ));
}
