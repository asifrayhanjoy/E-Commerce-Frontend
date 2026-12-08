import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isProduction = process.env.NODE_ENV === "production";

const normalizeServiceRoot = (value: string) =>
  value.trim().replace(/\/+$/, "").replace(/\/api(?:\/v1)?$/i, "");

const configuredGatewayUrl = [
  process.env.NEXT_PUBLIC_API_URL,
  process.env.NEXT_PUBLIC_SERVER_URI,
  process.env.API_GATEWAY_URL,
].find((value): value is string => Boolean(value?.trim()));
const gatewayRoot = configuredGatewayUrl
  ? normalizeServiceRoot(configuredGatewayUrl)
  : isProduction
    ? ""
    : "http://localhost:8080";

const recommendationRoot =
  process.env.RECOMMENDATION_SERVICE_URL?.trim()
    ? normalizeServiceRoot(process.env.RECOMMENDATION_SERVICE_URL)
    : isProduction
      ? ""
      : "http://localhost:8686";
const productServiceRoot = process.env.PRODUCT_SERVICE_URL?.trim()
  ? normalizeServiceRoot(process.env.PRODUCT_SERVICE_URL)
  : isProduction
    ? ""
    : "http://localhost:8181";

const upstreamUrls = [
  gatewayRoot ? `${gatewayRoot}/api/v1/ai/copilot` : "",
  recommendationRoot ? `${recommendationRoot}/api/v1/ai/copilot` : "",
  productServiceRoot ? `${productServiceRoot}/api/v1/ai/copilot` : "",
].filter((url, index, urls) => url && urls.indexOf(url) === index);

const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const query = isJsonObject(payload) ? payload.query : undefined;
  if (typeof query !== "string" || !query.trim() || query.length > 1000) {
    return NextResponse.json(
      {
        success: false,
        message: "Enter a shopping question of up to 1000 characters.",
      },
      { status: 400 }
    );
  }

  for (const upstreamUrl of upstreamUrls) {
    try {
      const upstreamResponse = await fetch(upstreamUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      const responseText = await upstreamResponse.text();
      let responseBody: unknown;
      try {
        responseBody = JSON.parse(responseText);
      } catch {
        responseBody = null;
      }

      if (!isJsonObject(responseBody)) {
        console.error("Copilot upstream returned a non-JSON response.", {
          status: upstreamResponse.status,
          upstreamUrl,
        });
        continue;
      }

      if (
        (upstreamResponse.status === 404 || upstreamResponse.status >= 500) &&
        upstreamUrls.indexOf(upstreamUrl) < upstreamUrls.length - 1
      ) {
        continue;
      }

      return NextResponse.json(responseBody, {
        status: upstreamResponse.status,
      });
    } catch (error) {
      console.error("Copilot upstream request failed.", {
        upstreamUrl,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }

  return NextResponse.json(
    {
      success: false,
      code: "COPILOT_UNAVAILABLE",
      message:
        "The shopping assistant is unavailable. Check that the API gateway and a recommendation or catalog service are running.",
    },
    { status: 503 }
  );
}
