"use client";

import { useId } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  CreditCard,
  History,
  Layers3,
  LayoutDashboard,
  LockKeyhole,
  Repeat2,
  Settings2,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { workspaceHref, workspacePath } from "@/lib/workspace-navigation";

interface NavigationItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

const dashboard = { id: "dashboard", label: "Visão do mês", icon: LayoutDashboard };
const bills = { id: "contas", label: "Contas", icon: CreditCard };
const incomes = { id: "receitas", label: "Receitas", icon: WalletCards };

const navigationGroups: { label?: string; items: NavigationItem[] }[] = [
  {
    label: "Dia a dia",
    items: [
      dashboard,
      bills,
      incomes,
      { id: "fluxos", label: "Fluxo de caixa", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Planejar",
    items: [
      { id: "recorrencias", label: "Recorrências", icon: Repeat2 },
      { id: "fechamento", label: "Fechamento do mês", icon: LockKeyhole },
    ],
  },
  {
    label: "Acompanhar",
    items: [
      { id: "analises", label: "Análises", icon: ChartNoAxesCombined },
      { id: "historico", label: "Histórico", icon: History },
      { id: "consolidado", label: "Visão consolidada", icon: Layers3 },
    ],
  },
  { items: [{ id: "configuracoes", label: "Configurações", icon: Settings2 }] },
];

const mobileShortcuts = {
  start: [{ ...dashboard, label: "Mês" }, bills],
  end: [incomes],
};

const mobileShortcutIds = [...mobileShortcuts.start, ...mobileShortcuts.end].map(({ id }) => id);

export const mobileBarItemClass =
  "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:text-primary";

export function screenFromPath(workspaceId: string, pathname: string): string {
  return (
    navigationGroups
      .flatMap((group) => group.items)
      .find((item) => pathname.startsWith(workspacePath(workspaceId, item.id)))?.id ?? "dashboard"
  );
}

export function isMobileShortcut(screen: string): boolean {
  return mobileShortcutIds.includes(screen);
}

interface MenuProps {
  workspaceId: string;
  month: string;
  currentScreen: string;
}

export function WorkspaceMenu({
  workspaceId,
  month,
  currentScreen,
  tone,
  onNavigate,
}: MenuProps & { tone: "sidebar" | "panel"; onNavigate?: () => void }) {
  const idPrefix = useId();
  const sidebar = tone === "sidebar";
  return (
    <div className="grid gap-4">
      {navigationGroups.map((group, index) => {
        const labelId = group.label ? `${idPrefix}-${index}` : undefined;
        return (
          <div key={group.label ?? "outros"}>
            {group.label ? (
              <p
                id={labelId}
                className={cn(
                  "px-3 pb-1 text-xs",
                  sidebar ? "text-[var(--sidebar-muted)]" : "text-muted-foreground",
                )}
              >
                {group.label}
              </p>
            ) : null}
            <ul aria-labelledby={labelId} className="grid gap-0.5">
              {group.items.map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <Link
                    href={workspaceHref(workspaceId, id, month)}
                    {...(onNavigate ? { onClick: onNavigate } : {})}
                    aria-current={currentScreen === id ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset aria-[current=page]:font-semibold",
                      sidebar
                        ? "min-h-10 text-[#d0e0da] hover:bg-white/10 hover:text-white focus-visible:ring-white/70 aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
                        : "min-h-11 text-foreground hover:bg-muted focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:text-primary",
                    )}
                  >
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function MobileShortcuts({
  workspaceId,
  month,
  currentScreen,
  position,
}: MenuProps & { position: keyof typeof mobileShortcuts }) {
  return mobileShortcuts[position].map(({ id, label, icon: Icon }) => (
    <Link
      key={id}
      href={workspaceHref(workspaceId, id, month)}
      aria-current={currentScreen === id ? "page" : undefined}
      className={mobileBarItemClass}
    >
      <Icon className="size-5" aria-hidden="true" />
      {label}
    </Link>
  ));
}
