import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getOidcTransactionSession, getSession } from "@saldo/auth/session";
import { getOidcConfiguration, resolveReturnTo } from "@/lib/oidc";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const canonicalOrigin = process.env.AUTH_ORIGIN ?? request.nextUrl.origin;
  const transaction = await getOidcTransactionSession();
  if (!transaction.codeVerifier || !transaction.state || !transaction.nonce) {
    const transactionCookiePresent = request.cookies.has("saldo.oidc");
    console.error(
      `[auth] OIDC callback session incomplete ${JSON.stringify({
        transactionCookiePresent,
        codeVerifierPresent: Boolean(transaction.codeVerifier),
        statePresent: Boolean(transaction.state),
        noncePresent: Boolean(transaction.nonce),
      })}`,
    );
    transaction.destroy();
    return NextResponse.redirect(new URL("/login?erro=sessao", canonicalOrigin));
  }

  let failureStage = "discovery";
  try {
    const { oidc, config } = await getOidcConfiguration();
    failureStage = "parse_incoming_callback";
    const incomingCallbackUrl = new URL(request.url);
    failureStage = "parse_configured_callback";
    const configuredCallback = new URL(
      process.env.OIDC_REDIRECT_URI ?? new URL("/api/auth/callback", canonicalOrigin).toString(),
    );
    failureStage = "validate_callback_path";
    if (incomingCallbackUrl.pathname !== configuredCallback.pathname) {
      throw new Error("O caminho do callback não corresponde ao URI OIDC configurado.");
    }
    failureStage = "build_callback_url";
    const callbackUrl = new URL(
      `${configuredCallback.pathname}${incomingCallbackUrl.search}`,
      configuredCallback.origin,
    );
    failureStage = "code_exchange";
    const tokens = await oidc.authorizationCodeGrant(
      config,
      callbackUrl,
      {
        pkceCodeVerifier: transaction.codeVerifier,
        expectedState: transaction.state,
        expectedNonce: transaction.nonce,
      },
      process.env.OIDC_RESOURCE ? { resource: process.env.OIDC_RESOURCE } : undefined,
    );
    failureStage = "claims_validation";
    const claims = tokens.claims();
    if (!tokens.access_token || !claims || typeof claims.sub !== "string") {
      throw new Error("Token sem identidade.");
    }

    const returnTo = resolveReturnTo(transaction.returnTo);
    const session = await getSession();
    session.accessToken = tokens.access_token;
    if (tokens.id_token) session.idToken = tokens.id_token;
    else delete session.idToken;
    session.expiresAt = Date.now() + (tokens.expires_in ?? 3600) * 1000;
    session.subject = claims.sub;
    if (typeof claims.name === "string") session.name = claims.name;
    else delete session.name;
    if (typeof claims.email === "string") session.email = claims.email;
    else delete session.email;
    failureStage = "session_save";
    await session.save();
    transaction.destroy();
    return NextResponse.redirect(returnTo);
  } catch (error) {
    const errorName =
      error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name)
        ? error.name
        : "UnknownError";
    const protocolError =
      typeof error === "object" &&
      error !== null &&
      "error" in error &&
      typeof error.error === "string" &&
      /^[A-Za-z0-9._-]{1,64}$/.test(error.error)
        ? error.error
        : undefined;
    const clientErrorCode =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Za-z0-9._-]{1,64}$/.test(error.code)
        ? error.code
        : undefined;
    const safeMessage =
      error instanceof TypeError &&
      [
        "discovery",
        "parse_incoming_callback",
        "parse_configured_callback",
        "build_callback_url",
      ].includes(failureStage)
        ? error.message
            .replace(/https?:\/\/[^\s?]+\?[^\s]+/g, "URL?[redacted]")
            .replace(/([?&][^=\s]+)=([^&\s]+)/g, "$1=[redacted]")
            .slice(0, 160)
        : undefined;
    console.error(
      `[auth] OIDC callback failed ${JSON.stringify({
        stage: failureStage,
        errorName,
        ...(protocolError ? { protocolError } : {}),
        ...(clientErrorCode ? { clientErrorCode } : {}),
        ...(safeMessage ? { safeMessage } : {}),
      })}`,
    );
    transaction.destroy();
    return NextResponse.redirect(new URL("/login?erro=oidc", canonicalOrigin));
  }
}
