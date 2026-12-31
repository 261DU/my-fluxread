import { NextRequest, NextResponse } from "next/server";
import { buildAuthHeaders, getActiveSession, requestMiniflux } from "@/lib/auth";
import { isPublicAddressError } from "@/lib/miniflux-network";

const endpoints: Record<string, RegExp> = {
  GET: /^v1\/(?:categories|feeds(?:\/counters|\/[1-9]\d*\/icon)?|entries(?:\/[1-9]\d*\/fetch-content)?)$/,
  POST: /^v1\/(?:categories|feeds)$/,
  PUT: /^v1\/(?:entries(?:\/[1-9]\d*\/bookmark)?|feeds\/(?:refresh|[1-9]\d*\/(?:refresh|mark-all-as-read))|(?:categories|users)\/[1-9]\d*\/mark-all-as-read)$/,
  DELETE: /^v1\/feeds\/[1-9]\d*$/,
};
const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: noStore });
}

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const joinedPath = path.join("/");
  if (!endpoints[req.method]?.test(joinedPath)) {
    return error("不支持此 API 路径", 404);
  }

  const site = req.headers.get("sec-fetch-site");
  if (req.method !== "GET" && (site === "cross-site" || site === "same-site")) {
    return error("请求来源无效", 403);
  }

  const session = await getActiveSession();
  if (!session) return error("未登录，请先连接 Miniflux 服务器", 401);

  try {
    const headers = buildAuthHeaders(session);
    const body = req.method === "GET" ? undefined : await req.text();
    if (body) headers["Content-Type"] = "application/json";
    const upstream = await requestMiniflux(session.url, "/" + joinedPath + req.nextUrl.search, {
      method: req.method,
      headers,
      body: body || undefined,
      signal: req.signal,
    });

    if (upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
      return new NextResponse(null, { status: upstream.status, headers: noStore });
    }
    const contentType = upstream.headers.get("content-type") || "";
    if (!/^application\/(?:json|[\w.+-]+\+json)(?:\s*;|$)/i.test(contentType)) {
      if (!upstream.ok) return error("Miniflux 请求失败（HTTP " + upstream.status + "）", upstream.status);
      if (!upstream.body || upstream.headers.get("content-length") === "0") {
        return new NextResponse(null, { status: upstream.status, headers: noStore });
      }
      await upstream.body.cancel();
      return error("Miniflux 返回了无效的响应类型", 502);
    }
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: { ...noStore, "Content-Type": "application/json" },
    });
  } catch (err) {
    if (isPublicAddressError(err)) {
      return error("私网 Miniflux 地址需要由管理员配置", 403);
    }
    if (err instanceof Error && err.name === "TimeoutError") {
      return error("Miniflux 请求超时", 504);
    }
    return error("无法连接到 Miniflux 服务器", 502);
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
