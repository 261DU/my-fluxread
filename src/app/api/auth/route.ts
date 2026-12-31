import { NextRequest, NextResponse } from "next/server";
import {
  buildAuthHeaders,
  createSession,
  getActiveSession,
  getConfiguredMinifluxUrls,
  normalizeUrl,
  requestMiniflux,
  revokeSession,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
} from "@/lib/auth";
import { isPublicAddressError } from "@/lib/miniflux-network";

const noStore = { "Cache-Control": "no-store" };

function json(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: noStore });
}

function crossOrigin(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  return site === "cross-site" || site === "same-site";
}

export async function GET(req: NextRequest) {
  const config = { configuredUrls: getConfiguredMinifluxUrls() };
  const session = await getActiveSession();
  if (!session) return json({ authenticated: false, ...config });

  try {
    const res = await requestMiniflux(session.url, "/v1/me", {
      headers: buildAuthHeaders(session),
      signal: req.signal,
    });
    if (!res.ok) {
      return json({ authenticated: false, ...config, error: "Miniflux 认证或连接失败（HTTP " + res.status + "）" });
    }
    const user = await res.json();
    return json({ authenticated: true, user, source: session.source, serverUrl: session.url });
  } catch (err) {
    const error = isPublicAddressError(err)
      ? "私网 Miniflux 地址需要由管理员配置"
      : "无法连接到 Miniflux 服务器";
    return json({ authenticated: false, ...config, error });
  }
}

export async function POST(req: NextRequest) {
  if (crossOrigin(req)) return json({ error: "请求来源无效" }, 403);
  const body = await req.json().catch(() => null);
  if (!body || (body.authType !== "basic" && body.authType !== "token")) {
    return json({ error: "登录参数无效" }, 400);
  }

  const requestedUrl = typeof body.url === "string" ? body.url.trim() : "";
  const url = requestedUrl ? normalizeUrl(requestedUrl) : getConfiguredMinifluxUrls()[0];
  if (!url) {
    return json({ error: "请输入有效的 HTTP 或 HTTPS Miniflux 地址" }, 400);
  }

  const session = {
    url,
    authType: body.authType as "token" | "basic",
    token: typeof body.token === "string" ? body.token.trim() : undefined,
    username: typeof body.username === "string" ? body.username.trim() : undefined,
    password: typeof body.password === "string" ? body.password : undefined,
  };
  if (session.authType === "token" && !session.token) {
    return json({ error: "请输入 API Token" }, 400);
  }
  if (session.authType === "basic" && (!session.username || !session.password)) {
    return json({ error: "请输入用户名和密码" }, 400);
  }

  try {
    const res = await requestMiniflux(url, "/v1/me", {
      headers: buildAuthHeaders(session),
      signal: req.signal,
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return json({ error: "认证失败，请检查 API Token 或用户名和密码" }, 401);
      }
      return json({ error: "无法连接到 Miniflux（HTTP " + res.status + "）" }, 502);
    }

    const user = await res.json();
    if (!Number.isSafeInteger(user?.id) || user.id <= 0) {
      return json({ error: "Miniflux 返回了无效的用户数据" }, 502);
    }
    revokeSession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const response = json({ authenticated: true, user, source: "cookie", serverUrl: url });
    response.cookies.delete("fluxread_session");
    response.cookies.set(SESSION_COOKIE_NAME, createSession(session), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
      secure: process.env.COOKIE_SECURE === "true" || req.nextUrl.protocol === "https:",
    });
    return response;
  } catch (err) {
    if (isPublicAddressError(err)) {
      return json({ error: "私网 Miniflux 地址需要由管理员配置" }, 403);
    }
    return json({ error: "无法连接到 Miniflux 服务器" }, 502);
  }
}

export async function DELETE(req: NextRequest) {
  if (crossOrigin(req)) return json({ error: "请求来源无效" }, 403);
  revokeSession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const response = json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete("fluxread_session");
  return response;
}
