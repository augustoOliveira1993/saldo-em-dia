import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/providers/app-providers";
import { getSession } from "@saldo/auth/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}>) {
  const { workspaceId } = await params;
  const demo = (process.env.AUTH_MODE ?? "demo") === "demo";
  if (demo && process.env.NODE_ENV === "production") redirect("/login");
  if (!demo) {
    const session = await getSession();
    // Server rendered at request time: the encrypted session has a separately checked API expiry.
    // eslint-disable-next-line react-hooks/purity
    if (!session.accessToken || (session.expiresAt ?? 0) <= Date.now()) redirect("/login");
  }

  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-background" />}>
      <AppProviders key={workspaceId} workspaceId={workspaceId}>
        <AppShell workspaceId={workspaceId}>{children}</AppShell>
      </AppProviders>
    </Suspense>
  );
}
