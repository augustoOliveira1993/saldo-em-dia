import Link from "next/link";

export default function WorkspaceNotFound() {
  return (
    <section className="mx-auto mt-12 max-w-lg rounded-lg border bg-card p-6 text-center">
      <h1 className="text-lg font-semibold">Espaço não encontrado</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Confira se você tem acesso a este espaço financeiro.
      </p>
      <Link className="mt-5 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href="/">
        Voltar para o início
      </Link>
    </section>
  );
}
