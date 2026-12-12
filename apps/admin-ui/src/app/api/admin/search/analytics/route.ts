import { NextResponse } from "next/server";
import { getAdminBackendBases } from "../_lib/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendBases = getAdminBackendBases();

const fallbackAnalytics = {
  totalSearches: 0,
  semanticHitRate: 0,
  lexicalHitRate: 0,
  hybridHitRate: 0,
  zeroResultRate: 0,
  avgLatencyMs: 0,
  topZeroQueries: [],
  searchModeDistribution: [],
};

const isAnalyticsPayload = (data: any) =>
  Boolean(data?.totalSearches !== undefined && Array.isArray(data?.searchModeDistribution));

const getBackendAnalytics = async () => {
  for (const base of backendBases) {
    for (const path of ["/api/v1/search/admin/analytics", "/auth/search/admin/analytics"]) {
      try {
        const response = await fetch(`${base}${path}`, {
          cache: "no-store",
          headers: {
            cookie: `access_token=${process.env.ADMIN_API_TOKEN || ""}`,
          },
        });
        if (!response.ok) continue;

        const data = await response.json();
        const analytics = data?.analytics ?? data?.data ?? data;
        if (isAnalyticsPayload(analytics)) return analytics;
      } catch {
        continue;
      }
    }
  }
  return null;
};

export async function GET() {
  try {
    const backendAnalytics = await getBackendAnalytics();
    if (backendAnalytics) {
      return NextResponse.json({
        success: true,
        analytics: backendAnalytics,
      });
    }
  } catch {
    // Fall through to fallback
  }

  return NextResponse.json({
    success: true,
    analytics: fallbackAnalytics,
  });
}