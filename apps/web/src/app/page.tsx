import { redirect } from "next/navigation";
import type { Session } from "@saldo/contracts";
import { getSession } from "@saldo/auth/session";

export const dynamic = "force-dynamic";

export default async function IndexPage() {
  if ((process.env.AUTH_MODE ?? "demo") === "demo") {
    const workspaceId = process.env.DEMO_WORKSPACE_ID ?? "demo";
    redirect(`/${encodeURIComponent(workspaceId)}/dashboard`);
  }

  const session = await getSession();
  if (!session.accessToken || (session.expiresAt ?? 0) <= Date.now()) redirect("/login");
  try {
    const response = await fetch(`${process.env.API_ORIGIN ?? "http://localhost:4000"}/api/v1/session`, {
      headers: { authorization: `Bearer ${session.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) redirect("/login?erro=sessao");
    const data = (await response.json()) as Session;
    const firstWorkspace = data.workspaces[0];
    if (firstWorkspace) redirect(`/${encodeURIComponent(firstWorkspace.id)}/dashboard`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/login?erro=api");
  }
  redirect("/onboarding");
}
