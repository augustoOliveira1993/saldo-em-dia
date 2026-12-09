import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { getOidcConfiguration, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ detail: "Origem inválida." }, { status: 403 });
  }
  const session = await getSession();
  const idToken = session.idToken;
  session.destroy();

  if ((process.env.AUTH_MODE ?? "demo") !== "oidc" || !idToken) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { oidc, config } = await getOidcConfiguration();
    const postLogoutRedirectUri = new URL(
      "/login",
      process.env.WEB_ORIGIN ?? request.nextUrl.origin,
    ).toString();
    const endSessionUrl = oidc.buildEndSessionUrl(config, {
      client_id: process.env.OIDC_CLIENT_ID ?? "",
      id_token_hint: idToken,
      post_logout_redirect_uri: postLogoutRedirectUri,
    });
    return NextResponse.json({ ok: true, redirectTo: endSessionUrl.toString() });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
