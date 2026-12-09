import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export interface AuthSessionData {
  accessToken?: string;
  idToken?: string;
  expiresAt?: number;
  subject?: string;
  name?: string;
  email?: string;
}

export interface OidcTransactionData {
  state?: string;
  nonce?: string;
  codeVerifier?: string;
  returnTo?: string;
}

function sessionOptions(options?: {
  cookieName?: string;
  ttl?: number;
  path?: string;
  shareDomain?: boolean;
}): SessionOptions {
  const password = process.env.SESSION_PASSWORD;
  if (!password || password.length < 32) {
    throw new Error("SESSION_PASSWORD precisa ter ao menos 32 caracteres.");
  }

  const domain = options?.shareDomain === false ? "" : process.env.SESSION_COOKIE_DOMAIN?.trim();
  return {
    password,
    cookieName: options?.cookieName ?? "saldo.sid",
    ttl: options?.ttl ?? 60 * 60 * 8,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: options?.path ?? "/",
      ...(domain ? { domain } : {}),
    },
  };
}

export async function getSession() {
  return getIronSession<AuthSessionData>(await cookies(), sessionOptions());
}

export async function getOidcTransactionSession() {
  return getIronSession<OidcTransactionData>(
    await cookies(),
    sessionOptions({ cookieName: "saldo.oidc", ttl: 5 * 60, path: "/api/auth", shareDomain: false }),
  );
}
