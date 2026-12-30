import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "fluxread_session";

export interface MinifluxSession {
  url: string;
  authType: "token" | "basic";
  token?: string;
  username?: string;
  password?: string;
  source: "cookie" | "env";
}

export function normalizeUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/v1$/i, "")
    .replace(/\/+$/, "");
}

export function getEnvMinifluxUrl(): string {
  return normalizeUrl(process.env.MINIFLUX_URL || "");
}

export function getEnvSession(): MinifluxSession | null {
  const url = getEnvMinifluxUrl();
  if (!url) return null;

  const apiKey = process.env.MINIFLUX_API_KEY?.trim();
  if (apiKey) {
    return {
      url,
      authType: "token",
      token: apiKey,
      source: "env",
    };
  }

  const username = process.env.MINIFLUX_USERNAME?.trim();
  const password = process.env.MINIFLUX_PASSWORD?.trim();
  if (username && password) {
    return {
      url,
      authType: "basic",
      username,
      password,
      source: "env",
    };
  }

  return null;
}

export async function getActiveSession(): Promise<MinifluxSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (raw) {
    try {
      const decoded = Buffer.from(raw, "base64url").toString("utf-8");
      const parsed = JSON.parse(decoded) as Omit<MinifluxSession, "source">;
      if (parsed.url && parsed.authType) {
        return {
          ...parsed,
          url: normalizeUrl(parsed.url),
          source: "cookie",
        };
      }
    } catch {
      // Ignore invalid cookie and fall back to env
    }
  }

  return getEnvSession();
}

export function encodeSessionCookie(
  session: Omit<MinifluxSession, "source">
): string {
  return Buffer.from(JSON.stringify(session), "utf-8").toString("base64url");
}

export function buildAuthHeaders(
  session: Pick<MinifluxSession, "authType" | "token" | "username" | "password">
): Record<string, string> {
  if (session.authType === "token" && session.token) {
    return {
      "X-Auth-Token": session.token,
    };
  }

  if (session.authType === "basic" && session.username && session.password) {
    const encoded = Buffer.from(
      `${session.username}:${session.password}`,
      "utf-8"
    ).toString("base64");
    return {
      Authorization: `Basic ${encoded}`,
    };
  }

  return {};
}
