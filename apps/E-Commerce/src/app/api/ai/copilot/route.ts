import type { NextRequest } from "next/server";
import { POST as proxyCopilotRequest } from "../../v1/ai/copilot/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return proxyCopilotRequest(request);
}
