import { NextResponse } from "next/server";
import { getAdminBackendBases } from "../_lib/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendBases = getAdminBackendBases();

const getBackendZeroResults = async (limit: number = 50) => {
  for (const base of backendBases) {
    for (const path of [
      `/api/v1/search/admin/zero-results?limit=${limit}`,
      `/auth/search/admin/zero-results?limit=${limit}`,
    ]) {
      try {
        const response = await fetch(`${base}${path}`, {
          cache: "no-store",
          headers: {
            cookie: `access_token=${process.env.ADMIN_API_TOKEN || ""}`,
          },
        });
        if (!response.ok) continue;

        const data = await response.json();
        const queries = data?.queries ?? data?.data ?? data;
        if (Array.isArray(queries)) return queries;
      } catch {
        continue;
      }
    }
  }
  return null;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "50");

  try {
    const backendQueries = await getBackendZeroResults(limit);
    if (backendQueries) {
      return NextResponse.json({
        success: true,
        queries: backendQueries,
      });
    }
  } catch {
    // Fall through to empty fallback
  }

  return NextResponse.json({
    success: true,
    queries: [],
  });
}