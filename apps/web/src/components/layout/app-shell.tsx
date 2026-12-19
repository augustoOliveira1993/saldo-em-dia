"use client";

import { CircleUserRound, LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session, Workspace } from "@saldo/contracts";
import { apiRequest } from "@saldo/api-client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { MonthCompetencePicker } from "@/components/layout/month-competence-picker";
import { QuickEntry } from "@/components/layout/quick-entry";
import {
  isMobileShortcut,
  mobileBarItemClass,
  MobileShortcuts,
  screenFromPath,
  WorkspaceMenu,
} from "@/components/layout/workspace-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspaceContext } from "@/providers/app-providers";
import { cn, competenceLabel } from "@/lib/utils";
import { workspaceHref } from "@/lib/workspace-navigation";

export function AppShell({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { month, setMonth, monthReady, monthError } = useWorkspaceContext();
  const [menuOpen, setMenuOpen] = useState(false);
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () => apiRequest<Session>("/v1/session"),
  });
  const currentScreen = screenFromPath(workspaceId, pathname);
  const workspaces = session.data?.workspaces ?? [];
  const activeWorkspace = workspaces.find((workspace) => workspace.id === workspaceId);
  const canCreate = activeWorkspace !== undefined && activeWorkspace.role !== "VIEWER";
  const menuProps = { workspaceId, month, currentScreen };

  async function logout() {
    queryClient.clear();
    if ((process.env.NEXT_PUBLIC_AUTH_MODE ?? "demo") === "demo") {
      router.replace("/login");
      router.refresh();
      return;
    }

    const authOrigin = process.env.NEXT_PUBLIC_AUTH_ORIGIN ?? "http://localhost:3003";
    const loginUrl = new URL("/login", authOrigin);
    loginUrl.searchParams.set("returnTo", window.location.origin);
    try {
      const response = await fetch(new URL("/api/auth/logout", authOrigin), {
        method: "POST",
        credentials: "include",
      });
      const payload: unknown = await response.json().catch(() => null);
      const redirectTo =
        typeof payload === "object" &&
        payload !== null &&
        "redirectTo" in payload &&
        typeof payload.redirectTo === "string"
          ? payload.redirectTo
          : undefined;
      window.location.assign(redirectTo ?? loginUrl.toString());
    } catch {
      window.location.assign(loginUrl.toString());
    }
  }

  function switchWorkspace(nextWorkspaceId: string) {
    if (nextWorkspaceId !== workspaceId)
      router.push(workspaceHref(nextWorkspaceId, currentScreen, month));
    setMenuOpen(false);
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-[var(--sidebar)] px-3 py-5 text-white lg:flex">
        <Link
          href={workspaceHref(workspaceId, "dashboard", month)}
          className="mb-7 flex items-center gap-3 px-2"
        >
          <span className="flex size-9 items-center justify-center rounded-md bg-white/10">
            <span className="size-3 rounded-sm bg-[#8bc9ae]" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold tracking-tight">Saldo em Dia</span>
            <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.16em] text-[#b3cbc3]">
              FINANÇAS COM CLAREZA
            </span>
          </span>
        </Link>

        <div className="mb-5 rounded-md border border-white/10 bg-white/5 p-2">
          <span className="mb-1.5 block px-1 text-[10px] font-semibold uppercase tracking-wide text-[#b3cbc3]">
            Espaço financeiro
          </span>
          <WorkspaceSwitcher
            workspaceId={workspaceId}
            workspaces={workspaces}
            loading={session.isPending}
            onChange={switchWorkspace}
            className="w-full border-white/10 bg-transparent text-white hover:bg-white/10"
          />
        </div>

        <nav
          aria-label="Navegação principal"
          className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-4"
        >
          <WorkspaceMenu {...menuProps} tone="sidebar" />
        </nav>

        <div className="border-t border-white/10 pt-4">
          <p className="px-2 text-[11px] leading-5 text-[#b3cbc3]">
            Registros manuais. Nenhum pagamento bancário é realizado.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-xs text-[#d0e0da] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sair da sessão
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
          <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Link
              href={workspaceHref(workspaceId, "dashboard", month)}
              className="hidden font-semibold tracking-tight sm:block lg:hidden"
            >
              Saldo em Dia
            </Link>
            <WorkspaceSwitcher
              workspaceId={workspaceId}
              workspaces={workspaces}
              loading={session.isPending}
              onChange={switchWorkspace}
              className="min-w-0 max-w-[200px] flex-1 sm:min-w-[170px] sm:max-w-none sm:flex-none lg:hidden"
            />
            <div className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
              <span>Planejamento mensal</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <MonthCompetencePicker value={month} onValueChange={setMonth} />
              <div className="hidden size-9 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary sm:flex">
                {(session.data?.actor.name?.[0] ?? "S").toLocaleUpperCase("pt-BR")}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8">
          {monthError ? (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-destructive"
            >
              <span>
                Não foi possível preparar os lançamentos de {competenceLabel(month)}. Verifique a
                conexão e tente novamente.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void queryClient.invalidateQueries({
                    queryKey: ["workspace", workspaceId, "month-generation", month],
                  })
                }
              >
                Tentar novamente
              </Button>
            </div>
          ) : null}
          {monthReady ? children : <PageLoading month={month} />}
        </main>

        <nav
          aria-label="Navegação móvel"
          className="sticky bottom-0 z-30 flex items-center border-t bg-card px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 lg:hidden"
        >
          <MobileShortcuts {...menuProps} position="start" />
          {canCreate ? <QuickEntry workspaceName={activeWorkspace.name} variant="bar" /> : null}
          <MobileShortcuts {...menuProps} position="end" />
          <Dialog
            open={menuOpen}
            onOpenChange={setMenuOpen}
            title="Navegação"
            description="Escolha uma área do seu espaço financeiro."
            className="inset-y-0 left-auto right-0 h-dvh max-h-none w-[min(340px,88%)] translate-x-0 translate-y-0 content-start rounded-none border-y-0 border-r-0"
            trigger={
              <button
                type="button"
                className={cn(
                  mobileBarItemClass,
                  !isMobileShortcut(currentScreen) && "text-primary",
                )}
              >
                <Menu className="size-5" aria-hidden="true" />
                <span className="text-xs font-semibold">Mais</span>
              </button>
            }
            footer={
              <Button variant="ghost" size="lg" onClick={() => void logout()}>
                <LogOut className="size-4" aria-hidden="true" />
                Sair da sessão
              </Button>
            }
          >
            <nav aria-label="Navegação completa">
              <WorkspaceMenu {...menuProps} tone="panel" onNavigate={() => setMenuOpen(false)} />
            </nav>
          </Dialog>
        </nav>
      </div>
    </div>
  );
}

function PageLoading({ month }: { month: string }) {
  return (
    <section
      aria-label={`Preparando a competência ${competenceLabel(month)}`}
      className="space-y-5"
    >
      <p role="status" className="sr-only">
        Preparando os lançamentos de {competenceLabel(month)}.
      </p>
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-lg border bg-card" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg border bg-card" />
    </section>
  );
}

function WorkspaceSwitcher({
  workspaceId,
  workspaces,
  loading,
  onChange,
  className,
}: {
  workspaceId: string;
  workspaces: Workspace[];
  loading: boolean;
  onChange: (workspaceId: string) => void;
  className?: string;
}) {
  const activeWorkspace = workspaces.find((workspace) => workspace.id === workspaceId);
  return (
    <Select value={workspaceId} onValueChange={onChange}>
      <SelectTrigger
        aria-label="Trocar espaço financeiro"
        disabled={loading || workspaces.length < 2}
        className={className}
      >
        <CircleUserRound className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">
          <SelectValue placeholder={loading ? "Carregando…" : "Meu espaço"}>
            {activeWorkspace?.name ?? (loading ? "Carregando…" : "Meu espaço")}
          </SelectValue>
        </span>
      </SelectTrigger>
      <SelectContent>
        {workspaces.map((workspace) => (
          <SelectItem key={workspace.id} value={workspace.id}>
            {workspace.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
