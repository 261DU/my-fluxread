import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { fetchMiniflux } from "@/lib/miniflux-network";

export const SESSION_COOKIE_NAME = "fluxread_session_id";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export interface MinifluxSession {
  url: string;
  authType: "token" | "basic";
  token?: string;
  username?: string;
  password?: string;
  source: "cookie" | "env";
}

export function normalizeUrl(raw: string): string {
  try {
    const url = new URL(raw.trim());
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username || url.password || url.search || url.hash
    ) return "";
    return url.origin + url.pathname.replace(/\/+$/, "").replace(/\/v1$/i, "").replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function getEnvMinifluxUrl(): string {
  return normalizeUrl(process.env.MINIFLUX_URL || "");
}

export function getConfiguredMinifluxUrls(): string[] {
  const urls = [getEnvMinifluxUrl(), ...(process.env.MINIFLUX_ALLOWED_URLS || "").split(",")];
  return [...new Set(urls.map(normalizeUrl).filter(Boolean))];
}

function getEnvSession(): MinifluxSession | null {
  const url = getEnvMinifluxUrl();
  if (!url) return null;

  const token = process.env.MINIFLUX_API_KEY?.trim();
  if (token) return { url, authType: "token", token, source: "env" };

  const username = process.env.MINIFLUX_USERNAME?.trim();
  const password = process.env.MINIFLUX_PASSWORD;
  if (username && password) {
    return { url, authType: "basic", username, password, source: "env" };
  }
  return null;
}

const runtime = globalThis as typeof globalThis & {
  fluxreadSessions?: Map<string, { session: MinifluxSession; expiresAt: number }>;
};
const sessions = runtime.fluxreadSessions ??= new Map();

export async function getActiveSession(): Promise<MinifluxSession | null> {
  const id = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (id) {
    const record = sessions.get(id);
    if (record && record.expiresAt > Date.now()) {
      return record.session;
    }
    sessions.delete(id);
  }
  return getEnvSession();
}

export function createSession(session: Omit<MinifluxSession, "source">): string {
  const now = Date.now();
  for (const [id, record] of sessions) {
    if (record.expiresAt <= now) sessions.delete(id);
  }
  if (sessions.size >= 1000) {
    const oldest = sessions.keys().next();
    if (!oldest.done) sessions.delete(oldest.value);
  }
  const id = randomBytes(32).toString("base64url");
  sessions.set(id, { session: { ...session, source: "cookie" }, expiresAt: now + SESSION_MAX_AGE * 1000 });
  return id;
}

export function revokeSession(id: string | undefined) {
  if (id) sessions.delete(id);
}

export function requestMiniflux(serverUrl: string, path: string, init: RequestInit) {
  return fetchMiniflux(serverUrl, path, getConfiguredMinifluxUrls().includes(serverUrl), init);
}

export function buildAuthHeaders(
  session: Pick<MinifluxSession, "authType" | "token" | "username" | "password">
): Record<string, string> {
  if (session.authType === "token" && session.token) {
    return { "X-Auth-Token": session.token };
  }
  if (session.authType === "basic" && session.username && session.password) {
    const credentials = session.username + ":" + session.password;
    return { Authorization: "Basic " + Buffer.from(credentials, "utf-8").toString("base64") };
  }
  return {};
}
