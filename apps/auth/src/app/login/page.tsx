import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = params.returnTo ? `?returnTo=${encodeURIComponent(params.returnTo)}` : "";

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1fr_440px]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#153a34] p-12 text-white lg:flex">
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white/10">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">Saldo em Dia</span>
        </div>
        <div className="relative z-10 max-w-xl pb-10">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[#b8d8ca]">
            Sua conta, em um só lugar
          </p>
          <h1 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight">
            Entre uma vez. Acesse seus aplicativos com segurança.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#d4e2dc]">
            O cadastro e a autenticação são centralizados para as aplicações do Saldo em Dia.
          </p>
        </div>
        <div className="absolute -bottom-24 -right-20 size-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-10 -right-6 size-64 rounded-full border border-white/10" />
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <KeyRound className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold">Saldo em Dia</span>
          </div>
          <div className="mb-7">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              Acesso central
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Entre na sua conta</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Use uma conta existente ou crie seu cadastro para continuar.
            </p>
          </div>

          {params.erro ? (
            <div role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Não foi possível concluir o acesso. Tente novamente.
            </div>
          ) : null}

          <div className="grid gap-3">
            <a
              href={`/api/auth/login${returnTo}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Entrar
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <Link
              href={`/api/auth/register${returnTo}`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md border bg-white px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Criar uma conta
            </Link>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-md border bg-white px-3.5 py-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p>Suas credenciais são administradas pelo serviço central de identidade.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
