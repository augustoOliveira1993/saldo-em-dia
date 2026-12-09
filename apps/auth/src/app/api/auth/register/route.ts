import type { NextRequest } from "next/server";
import { startAuthorization } from "@/lib/oidc";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return startAuthorization(request, "create");
}
