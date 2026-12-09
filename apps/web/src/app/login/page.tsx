import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const params = await searchParams;
  const demo = (process.env.AUTH_MODE ?? "demo") === "demo" && process.env.NODE_ENV !== "production";
  const hasError = Boolean(params.erro);
  const demoHref = `/${encodeURIComponent(process.env.DEMO_WORKSPACE_ID ?? "demo")}/dashboard`;
  if (!demo) {
    const authOrigin = process.env.AUTH_ORIGIN ?? "http://localhost:3003";
    const returnTo = new URL("/", process.env.WEB_ORIGIN ?? "http://localhost:3000").toString();
    const query = new URLSearchParams({ returnTo });
    if (params.erro) query.set("erro", params.erro);
    redirect(`${new URL("/login", authOrigin).toString()}?${query.toString()}`);
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1fr_440px]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#153a34] p-12 text-white lg:flex">
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white/10">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">Saldo em Dia</span>
        </div>
        <div className="relative z-10 max-w-xl pb-10">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[#b8d8ca]">
            Finanças com clareza
          </p>
          <h1 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight">
            Saiba o que você tem. Planeje o que vem.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#d4e2dc]">
            Acompanhe salários, contas e pagamentos em um só espaço financeiro.
          </p>
        </div>
        <p className="relative z-10 text-xs text-[#b8cfc7]">
          Seus registros são manuais. Nenhuma transferência é realizada.
        </p>
        <div className="absolute -bottom-24 -right-20 size-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-10 -right-6 size-64 rounded-full border border-white/10" />
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold">Saldo em Dia</span>
          </div>
          <div className="mb-7">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Bem-vindo</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Acesse seu espaço</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Entre para organizar o mês e acompanhar seu saldo.
            </p>
          </div>

          {hasError ? (
            <div role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-destructive">
              Não foi possível concluir o acesso. Tente novamente ou confira a configuração de identidade.
            </div>
          ) : null}

          <a
            href={demo ? demoHref : "/login"}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {demo ? "Entrar na demonstração" : "Continuar com sua conta"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>

          <div className="mt-5 flex items-start gap-2 rounded-md border bg-card px-3.5 py-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              A aplicação registra recebimentos e pagamentos manualmente. Ela não acessa sua conta
              bancária.
            </p>
          </div>
          <p className="mt-7 text-center text-xs text-muted-foreground">
            Primeiro acesso?{" "}
            {demo ? (
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href={demoHref}
              >
                Abrir demonstração
              </Link>
            ) : (
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href={demoHref}
              >
                Criar uma conta
              </Link>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
