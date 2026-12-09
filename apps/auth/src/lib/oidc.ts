import { getOidcTransactionSession } from "@saldo/auth/session";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

function authOrigin(request?: NextRequest): string {
  return process.env.AUTH_ORIGIN ?? request?.nextUrl.origin ?? "http://localhost:3003";
}

function configuredOrigins(): Set<string> {
  const configured = [
    process.env.AUTH_ORIGIN,
    process.env.WEB_ORIGIN,
    ...(process.env.AUTH_ALLOWED_ORIGINS ?? "").split(","),
  ];
  const origins = new Set<string>();
  for (const value of configured) {
    if (!value?.trim()) continue;
    try {
      const url = new URL(value.trim());
      if (url.protocol === "https:" || (process.env.NODE_ENV !== "production" && url.protocol === "http:")) {
        origins.add(url.origin);
      }
    } catch {
      continue;
    }
  }
  return origins;
}

export function isAllowedOrigin(origin: string): boolean {
  return configuredOrigins().has(origin);
}

export function resolveReturnTo(candidate?: string): string {
  const fallback = process.env.WEB_ORIGIN ?? authOrigin();
  if (!candidate) return new URL("/", fallback).toString();
  try {
    const target = new URL(candidate, fallback);
    if (configuredOrigins().has(target.origin)) return target.toString();
  } catch {
    // Use the configured web origin for malformed or untrusted return URLs.
  }
  return new URL("/", fallback).toString();
}

export async function getOidcConfiguration() {
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  const clientSecret = process.env.OIDC_CLIENT_SECRET;
  if (!issuer || !clientId || !clientSecret) {
    throw new Error("Configure OIDC_ISSUER, OIDC_CLIENT_ID e OIDC_CLIENT_SECRET.");
  }

  const issuerUrl = new URL(issuer);
  const oidc = await import("openid-client");
  const isLocalDevelopmentIssuer =
    process.env.NODE_ENV !== "production" &&
    issuerUrl.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(issuerUrl.hostname);
  const config = await oidc.discovery(
    issuerUrl,
    clientId,
    clientSecret,
    undefined,
    isLocalDevelopmentIssuer ? { execute: [oidc.allowInsecureRequests] } : undefined,
  );
  return { oidc, config };
}

export async function startAuthorization(request: NextRequest, prompt?: "login" | "create") {
  const canonicalOrigin = authOrigin(request);
  if (request.nextUrl.origin !== new URL(canonicalOrigin).origin) {
    return NextResponse.redirect(
      new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, canonicalOrigin),
    );
  }

  try {
    const { oidc, config } = await getOidcConfiguration();
    const session = await getOidcTransactionSession();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    session.codeVerifier = codeVerifier;
    session.state = state;
    session.nonce = nonce;
    session.returnTo = resolveReturnTo(request.nextUrl.searchParams.get("returnTo") ?? undefined);
    await session.save();

    const parameters: Record<string, string> = {
      redirect_uri:
        process.env.OIDC_REDIRECT_URI ?? new URL("/api/auth/callback", canonicalOrigin).toString(),
      scope: "openid profile email",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      nonce,
    };
    if (prompt) parameters.prompt = prompt;
    if (process.env.OIDC_RESOURCE) parameters.resource = process.env.OIDC_RESOURCE;
    return NextResponse.redirect(oidc.buildAuthorizationUrl(config, parameters));
  } catch {
    return NextResponse.json(
      { detail: "Não foi possível iniciar o acesso. Confira a configuração OIDC." },
      { status: 503 },
    );
  }
}
