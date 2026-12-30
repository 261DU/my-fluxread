import { NextRequest, NextResponse } from "next/server";
import {
  buildAuthHeaders,
  encodeSessionCookie,
  getActiveSession,
  getEnvMinifluxUrl,
  normalizeUrl,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET() {
  const envUrl = getEnvMinifluxUrl();
  const session = await getActiveSession();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      hasEnvUrl: Boolean(envUrl),
      envUrlHint: envUrl || undefined,
    });
  }

  try {
    const res = await fetch(`${session.url}/v1/me`, {
      headers: buildAuthHeaders(session),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({
        authenticated: false,
        hasEnvUrl: Boolean(envUrl),
        envUrlHint: envUrl || undefined,
        error: `Miniflux returned ${res.status}`,
      });
    }

    const user = await res.json();
    return NextResponse.json({
      authenticated: true,
      user,
      source: session.source,
      serverUrl: session.url,
      hasEnvUrl: Boolean(envUrl),
    });
  } catch (err) {
    return NextResponse.json({
      authenticated: false,
      hasEnvUrl: Boolean(envUrl),
      envUrlHint: envUrl || undefined,
      error: err instanceof Error ? err.message : "Unable to reach Miniflux",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const authType = body.authType === "basic" ? "basic" : "token";
    const envUrl = getEnvMinifluxUrl();
    const targetUrl = normalizeUrl(body.url || envUrl || "");

    if (!targetUrl) {
      return NextResponse.json(
        { error: "请输入 Miniflux 服务器地址" },
        { status: 400 }
      );
    }

    const sessionPayload = {
      url: targetUrl,
      authType,
      token: authType === "token" ? String(body.token || "").trim() : undefined,
      username:
        authType === "basic" ? String(body.username || "").trim() : undefined,
      password:
        authType === "basic" ? String(body.password || "") : undefined,
    } as const;

    if (authType === "token" && !sessionPayload.token) {
      return NextResponse.json(
        { error: "请输入 API Token" },
        { status: 400 }
      );
    }
    if (
      authType === "basic" &&
      (!sessionPayload.username || !sessionPayload.password)
    ) {
      return NextResponse.json(
        { error: "请输入用户名和密码" },
        { status: 400 }
      );
    }

    const res = await fetch(`${targetUrl}/v1/me`, {
      headers: buildAuthHeaders(sessionPayload),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg =
        res.status === 401
          ? "认证失败：请检查 API Token 或用户名密码"
          : `连接失败（HTTP ${res.status}）`;
      return NextResponse.json({ error: msg }, { status: 401 });
    }

    const user = await res.json();
    const response = NextResponse.json({
      authenticated: true,
      user,
      source: "cookie",
      serverUrl: targetUrl,
    });

    response.cookies.set(
      SESSION_COOKIE_NAME,
      encodeSessionCookie(sessionPayload),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        secure: process.env.COOKIE_SECURE === "true",
      }
    );

    return response;
  } catch (err) {
    const cause =
      err instanceof Error && "cause" in err
        ? (err.cause as { code?: string; message?: string } | undefined)
        : undefined;
    const detail = cause?.message || cause?.code || (err instanceof Error ? err.message : "");
    return NextResponse.json(
      {
        error: detail
          ? `无法连接到 Miniflux 服务器：${detail}`
          : "无法连接到 Miniflux 服务器",
      },
      { status: 502 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
