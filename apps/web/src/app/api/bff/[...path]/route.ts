import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSession } from "@saldo/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

function matchesRequestOrigin(request: NextRequest, origin: string): boolean {
  try {
    const parsedOrigin = new URL(origin);
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol;
    return (
      parsedOrigin.host === host &&
      parsedOrigin.protocol === (protocol.endsWith(":") ? protocol : `${protocol}:`)
    );
  } catch {
    return false;
  }
}

async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const method = request.method.toUpperCase();
  if (!["GET", "POST", "PATCH"].includes(method)) {
    return NextResponse.json({ detail: "Método não permitido." }, { status: 405 });
  }
  const origin = request.headers.get("origin");
  if (method !== "GET" && origin && !matchesRequestOrigin(request, origin)) {
    return NextResponse.json({ detail: "Origem inválida." }, { status: 403 });
  }

  const { path } = await context.params;
  if (path.some((segment) => segment === "." || segment === "..")) {
    return NextResponse.json({ detail: "Rota inválida." }, { status: 400 });
  }

  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:4000";
  const upstream = new URL("/api/" + path.map(encodeURIComponent).join("/"), apiOrigin);
  upstream.search = request.nextUrl.search;
  const headers = new Headers();
  headers.set("accept", "application/json, application/problem+json");
  headers.set("x-request-id", request.headers.get("x-request-id") ?? randomUUID());
  const contentType = request.headers.get("content-type");
  const idempotencyKey = request.headers.get("idempotency-key");
  if (contentType) headers.set("content-type", contentType);
  if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);

  const authMode = process.env.AUTH_MODE ?? "demo";
  if (authMode === "demo" && process.env.NODE_ENV !== "production") {
    headers.set("x-demo-actor", process.env.DEMO_USER_ID ?? "demo-user");
  } else {
    const session = await getSession();
    if (!session.accessToken || (session.expiresAt ?? 0) <= Date.now()) {
      session.destroy();
      return NextResponse.json({ detail: "Sua sessão expirou. Entre novamente." }, { status: 401 });
    }
    headers.set("authorization", "Bearer " + session.accessToken);
  }

  try {
    const response = await fetch(upstream, {
      method,
      headers,
      ...(method !== "GET" ? { body: await request.text() } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const responseHeaders = new Headers({
      "cache-control": "private, no-store",
      "content-type": response.headers.get("content-type") ?? "application/json",
    });
    const requestId = response.headers.get("x-request-id");
    if (requestId) responseHeaders.set("x-request-id", requestId);
    return new NextResponse(response.body, { status: response.status, headers: responseHeaders });
  } catch {
    return NextResponse.json(
      { detail: "A API está indisponível. Tente novamente em instantes." },
      { status: 503 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
