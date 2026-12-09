import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export interface AuthSessionData {
  accessToken?: string;
  idToken?: string;
  expiresAt?: number;
  subject?: string;
  name?: string;
  email?: string;
  state?: string;
  nonce?: string;
  codeVerifier?: string;
  returnTo?: string;
}

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_PASSWORD;
  if (!password || password.length < 32) {
    throw new Error("SESSION_PASSWORD precisa ter ao menos 32 caracteres.");
  }

  const domain = process.env.SESSION_COOKIE_DOMAIN?.trim();
  return {
    password,
    cookieName: "saldo.sid",
    ttl: 60 * 60 * 8,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      ...(domain ? { domain } : {}),
    },
  };
}

export async function getSession() {
  return getIronSession<AuthSessionData>(await cookies(), sessionOptions());
}
