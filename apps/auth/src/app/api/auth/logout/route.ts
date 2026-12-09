import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSession } from "@saldo/auth/session";
import { getOidcConfiguration, isAllowedOrigin } from "@/lib/oidc";

export const runtime = "nodejs";

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({ Vary: "Origin" });
  if (origin && isAllowedOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
  }
  return headers;
}

export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && !isAllowedOrigin(origin)) {
    return NextResponse.json({ detail: "Origem inválida." }, { status: 403 });
  }
  const response = new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
  response.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "content-type");
  return response;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && !isAllowedOrigin(origin)) {
    return NextResponse.json({ detail: "Origem inválida." }, { status: 403 });
  }

  const session = await getSession();
  const idToken = session.idToken;
  session.destroy();
  if (!idToken) {
    return NextResponse.json({ ok: true }, { headers: corsHeaders(origin) });
  }

  try {
    const { oidc, config } = await getOidcConfiguration();
    const authOrigin = process.env.AUTH_ORIGIN ?? request.nextUrl.origin;
    const endSessionUrl = oidc.buildEndSessionUrl(config, {
      client_id: process.env.OIDC_CLIENT_ID ?? "",
      id_token_hint: idToken,
      post_logout_redirect_uri: new URL("/login", authOrigin).toString(),
    });
    return NextResponse.json(
      { ok: true, redirectTo: endSessionUrl.toString() },
      { headers: corsHeaders(origin) },
    );
  } catch {
    return NextResponse.json({ ok: true }, { headers: corsHeaders(origin) });
  }
}
