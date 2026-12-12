import { NextResponse } from "next/server";
import { getAdminBackendBases } from "../_lib/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendBases = getAdminBackendBases();

const triggerBackendReindex = async (shopId?: string) => {
  for (const base of backendBases) {
    for (const path of ["/api/v1/search/admin/reindex", "/auth/search/admin/reindex"]) {
      try {
        const response = await fetch(`${base}${path}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: `access_token=${process.env.ADMIN_API_TOKEN || ""}`,
          },
          body: JSON.stringify({ shopId }),
        });
        if (!response.ok) continue;

        const data = await response.json();
        return data;
      } catch {
        continue;
      }
    }
  }
  return null;
};

export async function POST(request: Request) {
  try {
    let body: { shopId?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    const result = await triggerBackendReindex(body.shopId);
    if (result) {
      return NextResponse.json(result);
    }
  } catch {
    // Fall through to fallback
  }

  return NextResponse.json({
    success: true,
    message: "Re-index triggered (mock/fallback mode)",
    processed: 0,
    failed: 0,
  });
}