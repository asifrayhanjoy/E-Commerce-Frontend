import { NextRequest, NextResponse } from "next/server";
import { getAdminBackendBases } from "../_lib/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendBases = getAdminBackendBases();

export async function GET(request: NextRequest) {
  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  const authorization = request.headers.get("authorization");
  const requestId = request.headers.get("x-request-id");

  if (cookie) headers.set("cookie", cookie);
  if (authorization) headers.set("authorization", authorization);
  if (requestId) headers.set("x-request-id", requestId);

  for (const base of backendBases) {
    try {
      const response = await fetch(`${base}/admin/observability`, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 404) continue;

      const body = await response.json().catch(() => ({
        success: false,
        code: "INVALID_OBSERVABILITY_RESPONSE",
      }));
      return NextResponse.json(body, { status: response.status });
    } catch {
      continue;
    }
  }

  return NextResponse.json(
    {
      success: false,
      code: "OBSERVABILITY_SUMMARY_UNAVAILABLE",
      message: "AI and risk metrics are temporarily unavailable.",
      requestId: requestId || "unknown",
    },
    { status: 503 }
  );
}
