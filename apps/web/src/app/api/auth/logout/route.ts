import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ detail: "Origem inválida." }, { status: 403 });
  }
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ ok: true });
}
