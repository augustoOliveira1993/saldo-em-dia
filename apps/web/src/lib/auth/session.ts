import "server-only";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export interface OidcSessionData {
  accessToken?: string;
  expiresAt?: number;
  subject?: string;
  name?: string;
  email?: string;
  state?: string;
  nonce?: string;
  codeVerifier?: string;
}

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_PASSWORD;
  if (!password || password.length < 32) {
    throw new Error("SESSION_PASSWORD precisa ter ao menos 32 caracteres.");
  }
  return {
    password,
    cookieName: "saldo.sid",
    ttl: 60 * 60 * 8,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  };
}

export async function getSession() {
  return getIronSession<OidcSessionData>(await cookies(), sessionOptions());
}

export async function getOidcConfiguration() {
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  const clientSecret = process.env.OIDC_CLIENT_SECRET;
  if (!issuer || !clientId || !clientSecret) {
    throw new Error("Configure OIDC_ISSUER, OIDC_CLIENT_ID e OIDC_CLIENT_SECRET.");
  }
  const oidc = await import("openid-client");
  const config = await oidc.discovery(new URL(issuer), clientId, clientSecret);
  return { oidc, config };
}
