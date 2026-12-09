"use client";

import {
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  CreditCard,
  History,
  Layers3,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat2,
  Settings2,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session, Workspace } from "@saldo/contracts";
import { apiRequest } from "@saldo/api-client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspaceContext } from "@/providers/app-providers";
import { competenceLabel, currentCompetence } from "@/lib/utils";
import { workspaceHref, workspacePath } from "@/lib/workspace-navigation";

const navigation = [
  { id: "dashboard", label: "Visão do mês", icon: LayoutDashboard },
  { id: "consolidado", label: "Visão consolidada", icon: Layers3 },
  { id: "receitas", label: "Receitas", icon: WalletCards },
  { id: "contas", label: "Contas", icon: CreditCard },
  { id: "recorrencias", label: "Recorrências", icon: Repeat2 },
  { id: "historico", label: "Histórico", icon: History },
  { id: "configuracoes", label: "Configurações", icon: Settings2 },
  { id: "fluxos", label: "Fluxo de caixa", icon: ArrowLeftRight },
];

function monthOptions(): string[] {
  const [year, month] = currentCompetence().split("-").map(Number);
  return Array.from({ length: 16 }, (_, index) => {
    const date = new Date(Date.UTC(year!, month! - 13 + index, 1));
    return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
  });
}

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
  const currentScreen =
    navigation.find((item) => pathname.startsWith(workspacePath(workspaceId, item.id)))?.id ?? "dashboard";
  const workspaces = session.data?.workspaces ?? [];
  const monthList = monthOptions();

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

  function navigationLinks(mobile = false) {
    return navigation.map((item) => {
      const active = currentScreen === item.id;
      const Icon = item.icon;
      return (
        <Link
          key={item.id}
          href={workspaceHref(workspaceId, item.id, month)}
          onClick={() => setMenuOpen(false)}
          aria-current={active ? "page" : undefined}
          className={
            mobile
              ? "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-foreground hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary"
              : "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-[#d0e0da] transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
          }
        >
          <Icon className="size-[17px] shrink-0" aria-hidden="true" />
          <span>{item.label}</span>
        </Link>
      );
    });
  }

  function switchWorkspace(nextWorkspaceId: string) {
    if (nextWorkspaceId !== workspaceId) router.push(workspaceHref(nextWorkspaceId, currentScreen, month));
    setMenuOpen(false);
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-[var(--sidebar)] px-3 py-5 text-white lg:flex">
        <Link href={workspaceHref(workspaceId, "dashboard", month)} className="mb-7 flex items-center gap-3 px-2">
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

        <nav aria-label="Navegação principal" className="flex flex-col gap-1">
          {navigationLinks()}
        </nav>

        <div className="mt-auto border-t border-white/10 pt-4">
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

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
          <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              aria-label="Abrir navegação"
              onClick={() => setMenuOpen(true)}
            >
              <Menu className="size-4" aria-hidden="true" />
            </Button>
            <Link href={workspaceHref(workspaceId, "dashboard", month)} className="hidden font-semibold tracking-tight sm:block lg:hidden">
              Saldo em Dia
            </Link>
            <WorkspaceSwitcher
              workspaceId={workspaceId}
              workspaces={workspaces}
              loading={session.isPending}
              onChange={switchWorkspace}
              className="min-w-[108px] max-w-[132px] lg:hidden sm:min-w-[170px] sm:max-w-none"
            />
            <div className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
              <span>Planejamento mensal</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="competence-select" className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                <CalendarDays className="size-4" aria-hidden="true" />
                Competência
              </label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger id="competence-select" aria-label="Selecionar competência" className="min-w-[150px] max-[380px]:min-w-[116px]">
                  <SelectValue className="min-w-0 truncate">{competenceLabel(month)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {monthList.map((value) => (
                    <SelectItem key={value} value={value}>
                      {competenceLabel(value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="hidden size-9 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary sm:flex">
                {(session.data?.actor.name?.[0] ?? "S").toLocaleUpperCase("pt-BR")}
              </div>
            </div>
          </div>
          <nav aria-label="Navegação móvel" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {navigation.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const active = currentScreen === item.id;
              return (
                <Link
                  key={item.id}
                  href={workspaceHref(workspaceId, item.id, month)}
                  aria-current={active ? "page" : undefined}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary"
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              <ChevronDown className="size-3.5" aria-hidden="true" />
              Mais
            </button>
          </nav>
        </header>

        <main className="mx-auto min-h-[calc(100vh-68px)] max-w-[1440px] px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8">
          {monthError ? (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-destructive">
              <span>Não foi possível preparar os lançamentos deste mês. Tente novamente.</span>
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
          {monthReady ? children : <PageLoading />}
        </main>
      </div>

      <Dialog
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title="Navegação"
        description="Escolha uma área do seu espaço financeiro."
        footer={
          <Button variant="ghost" onClick={() => void logout()}>
            <LogOut className="size-4" aria-hidden="true" />
            Sair da sessão
          </Button>
        }
      >
        <nav aria-label="Navegação completa" className="grid gap-1">
          {navigationLinks(true)}
        </nav>
      </Dialog>
    </div>
  );
}

function PageLoading() {
  return (
    <section aria-label="Preparando o mês" className="space-y-5">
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
        <SelectValue
          className="min-w-0 flex-1 truncate text-left"
          placeholder={loading ? "Carregando…" : "Meu espaço"}
        >
          {activeWorkspace?.name ?? (loading ? "Carregando…" : "Meu espaço")}
        </SelectValue>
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
