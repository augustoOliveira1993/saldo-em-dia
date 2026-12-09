import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { getOidcConfiguration, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const webOrigin = process.env.WEB_ORIGIN;
  if (webOrigin && request.nextUrl.origin !== new URL(webOrigin).origin) {
    return NextResponse.redirect(new URL("/api/auth/login", webOrigin));
  }

  const authMode = process.env.AUTH_MODE ?? "demo";
  if (authMode === "demo" && process.env.NODE_ENV !== "production") {
    return NextResponse.redirect(new URL("/demo/dashboard", request.url));
  }

  try {
    const { oidc, config } = await getOidcConfiguration();
    const session = await getSession();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    session.codeVerifier = codeVerifier;
    session.state = state;
    session.nonce = nonce;
    await session.save();

    const parameters: Record<string, string> = {
      redirect_uri: process.env.OIDC_REDIRECT_URI ?? new URL("/api/auth/callback", request.url).toString(),
      scope: "openid profile email",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      nonce,
    };
    if (process.env.OIDC_RESOURCE) parameters.resource = process.env.OIDC_RESOURCE;
    const authorizationUrl = oidc.buildAuthorizationUrl(config, parameters);
    return NextResponse.redirect(authorizationUrl);
  } catch {
    return NextResponse.json(
      { detail: "Não foi possível iniciar o acesso. Confira a configuração OIDC." },
      { status: 503 },
    );
  }
}
