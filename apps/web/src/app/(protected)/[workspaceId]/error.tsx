"use client";

import { Button } from "@/components/ui/button";

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto mt-12 max-w-lg rounded-lg border bg-card p-6 text-center">
      <h1 className="text-lg font-semibold">Não foi possível carregar esta tela</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Seus dados continuam preservados. Tente novamente.
      </p>
      <Button className="mt-5" onClick={reset}>Tentar novamente</Button>
    </section>
  );
}
