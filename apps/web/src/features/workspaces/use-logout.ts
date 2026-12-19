"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return async function logout() {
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
  };
}
