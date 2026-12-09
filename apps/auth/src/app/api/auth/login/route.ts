import type { NextRequest } from "next/server";
import { startAuthorization } from "@/lib/oidc";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const forceLogin = request.nextUrl.searchParams.get("reauth") === "1";
  return startAuthorization(request, forceLogin ? "login" : undefined);
}
