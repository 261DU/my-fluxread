import { NextRequest, NextResponse } from "next/server";
import { buildAuthHeaders, getActiveSession } from "@/lib/auth";

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json(
      { error: "未登录，请先连接 Miniflux 服务器" },
      { status: 401 }
    );
  }

  const { path } = await context.params;
  const joinedPath = path.join("/");

  if (!joinedPath.startsWith("v1/")) {
    return NextResponse.json({ error: "Invalid API path" }, { status: 400 });
  }

  const search = req.nextUrl.search || "";
  const targetUrl = `${session.url}/${joinedPath}${search}`;

  const headers: Record<string, string> = {
    ...buildAuthHeaders(session),
  };

  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  let body: string | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const text = await req.text();
    if (text) {
      body = text;
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
    });

    if (upstream.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const upstreamContentType =
      upstream.headers.get("content-type") || "application/json";
    const data = await upstream.arrayBuffer();

    return new NextResponse(data, {
      status: upstream.status,
      headers: {
        "Content-Type": upstreamContentType,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Miniflux 请求失败：${err.message}`
            : "Miniflux 请求失败",
      },
      { status: 502 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
export const PATCH = proxyRequest;
