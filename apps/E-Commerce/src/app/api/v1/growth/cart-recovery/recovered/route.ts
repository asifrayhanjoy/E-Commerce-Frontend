import { NextRequest, NextResponse } from "next/server";

const isProduction = process.env.NODE_ENV === "production";

const normalizeApiRoot = (url: string) =>
  url.replace(/\/$/, "").replace(/\/api\/v1\/?$/, "");

const getServiceRoot = (
  configuredUrls: Array<string | undefined>,
  localFallback: string
) => {
  const configuredUrl = configuredUrls.find((url) => url?.trim());

  if (configuredUrl) {
    return normalizeApiRoot(configuredUrl.trim());
  }

  return isProduction ? "" : localFallback;
};

const gatewayUrl = getServiceRoot(
  [
    process.env.NEXT_PUBLIC_API_URL,
    process.env.NEXT_PUBLIC_SERVER_URI,
    process.env.API_GATEWAY_URL,
  ],
  "http://localhost:8080"
);

export async function POST(request: NextRequest) {
  const targetUrl = gatewayUrl
    ? `${gatewayUrl}/api/v1/growth/cart-recovery/recovered`
    : "";

  if (!targetUrl) {
    return NextResponse.json(
      { message: "Backend service URL is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const requestHeaders = new Headers();

    const contentType = request.headers.get("content-type");
    const cookie = request.headers.get("cookie");
    const authorization = request.headers.get("authorization");
    const authRole = request.headers.get("x-auth-role");

    if (contentType) {
      requestHeaders.set("content-type", contentType);
    }
    if (cookie) {
      requestHeaders.set("cookie", cookie);
    }
    if (authorization) {
      requestHeaders.set("authorization", authorization);
    }
    if (authRole) {
      requestHeaders.set("x-auth-role", authRole);
    }

    const upstreamResponse = await fetch(targetUrl, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const responseContentType = upstreamResponse.headers.get("content-type");

    if (responseContentType) {
      responseHeaders.set("content-type", responseContentType);
    }

    // Copy cookies
    const getSetCookie = (upstreamResponse.headers as any).getSetCookie;
    const setCookies =
      typeof getSetCookie === "function"
        ? getSetCookie.call(upstreamResponse.headers)
        : (upstreamResponse.headers.get("set-cookie") || "").split(/,(?=\s*[^;,=\s]+=[^;,]+)/g).map((v) => v.trim());

    setCookies
      .filter(Boolean)
      .forEach((cookie: string) =>
        responseHeaders.append("set-cookie", /;\s*path=/i.test(cookie) ? cookie : `${cookie}; Path=/`)
      );

    return new Response(await upstreamResponse.arrayBuffer(), {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { message: "Backend service is unavailable." },
      { status: 502 }
    );
  }
}