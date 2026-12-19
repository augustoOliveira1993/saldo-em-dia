import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = params.returnTo ? `?returnTo=${encodeURIComponent(params.returnTo)}` : "";

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.2fr_1fr]">
      <section className="hidden flex-col justify-between gap-12 bg-[#153a34] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white/10">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">Saldo em Dia</span>
        </div>
        <div className="max-w-xl">
          <h1 className="text-balance text-[44px] font-semibold leading-[1.12] tracking-tight">
            Saiba o que você tem. Planeje o que vem.
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-7 text-[#d4e2dc]">
            Salários, contas e pagamentos da casa em um só espaço financeiro.
          </p>
        </div>
        <p
          aria-hidden="true"
          className="flex flex-wrap gap-x-3.5 gap-y-2 text-lg font-semibold text-[#d4e2dc]"
        >
          <span>Disponível</span>
          <span className="text-[#8bc9ae]">+</span>
          <span>A receber</span>
          <span className="text-[#8bc9ae]">−</span>
          <span>A pagar</span>
          <span className="text-[#8bc9ae]">=</span>
          <span className="text-white">Previsto</span>
        </p>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-5">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-lg bg-[#e6f4ee] text-primary">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold">Saldo em Dia</span>
          </div>
          <div>
            <h2 className="text-[26px] font-semibold leading-tight tracking-tight">
              Acesse seu espaço
            </h2>
            <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
              Entre para organizar o mês e acompanhar seu saldo.
            </p>
          </div>
          {params.erro ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              Não foi possível concluir o acesso. Tente novamente em instantes.
            </div>
          ) : null}
          <div className="grid gap-3">
            <a
              href={`/api/auth/login${returnTo}`}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-[15px] font-medium text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Continuar com sua conta
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            {/* Link comum: pré-carregar esta rota iniciaria um cadastro sem a pessoa pedir. */}
            <a
              href={`/api/auth/register${returnTo}`}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-md border bg-white px-4 text-[15px] font-medium text-foreground transition-colors hover:bg-[#eff3f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Criar uma conta
            </a>
          </div>
          <p className="flex items-start gap-2.5 text-[13px] leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Você registra tudo manualmente. O Saldo em Dia não acessa sua conta bancária e não faz
            transferências.
          </p>
        </div>
      </section>
    </main>
  );
}
