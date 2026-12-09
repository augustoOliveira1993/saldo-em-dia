import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { getOidcConfiguration, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const webOrigin = process.env.WEB_ORIGIN ?? request.nextUrl.origin;
  const session = await getSession();
  if (!session.codeVerifier || !session.state || !session.nonce) {
    session.destroy();
    return NextResponse.redirect(new URL("/login?erro=sessao", webOrigin));
  }

  try {
    const { oidc, config } = await getOidcConfiguration();
    const callbackUrl = new URL(request.url);
    const configuredCallback = new URL(
      process.env.OIDC_REDIRECT_URI ?? new URL("/api/auth/callback", webOrigin).toString(),
    );
    callbackUrl.origin = configuredCallback.origin;
    const tokens = await oidc.authorizationCodeGrant(
      config,
      callbackUrl,
      {
        pkceCodeVerifier: session.codeVerifier,
        expectedState: session.state,
        expectedNonce: session.nonce,
      },
      process.env.OIDC_RESOURCE ? { resource: process.env.OIDC_RESOURCE } : undefined,
    );
    const claims = tokens.claims();
    if (!tokens.access_token || !claims || typeof claims.sub !== "string") {
      throw new Error("Token sem identidade.");
    }
    session.accessToken = tokens.access_token;
    if (tokens.id_token) session.idToken = tokens.id_token;
    else delete session.idToken;
    session.expiresAt = Date.now() + (tokens.expires_in ?? 3600) * 1000;
    session.subject = claims.sub;
    if (typeof claims.name === "string") session.name = claims.name;
    else delete session.name;
    if (typeof claims.email === "string") session.email = claims.email;
    else delete session.email;
    delete session.codeVerifier;
    delete session.state;
    delete session.nonce;
    await session.save();
    return NextResponse.redirect(new URL("/", webOrigin));
  } catch {
    session.destroy();
    return NextResponse.redirect(new URL("/login?erro=oidc", webOrigin));
  }
}
