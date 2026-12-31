import type {
  MinifluxCategory,
  MinifluxEntriesResponse,
  MinifluxFeed,
  MinifluxFeedCounters,
  MinifluxIconData,
  MinifluxUser,
} from "@/types/miniflux";

export interface AuthStatus {
  authenticated: boolean;
  user?: MinifluxUser;
  source?: "cookie" | "env";
  serverUrl?: string;
  configuredUrls?: string[];
  error?: string;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    if (res.ok) throw new Error("服务器返回了无效的数据");
    json = undefined;
  }

  if (!res.ok) {
    const errObj = json as { error_message?: string; error?: string } | undefined;
    const message =
      errObj?.error_message ||
      errObj?.error ||
      `请求失败 (${res.status})`;
    throw new Error(message);
  }

  return json as T;
}

export const authApi = {
  getStatus: () => apiFetch<AuthStatus>("/api/auth"),
  login: (payload: {
    url?: string;
    authType: "token" | "basic";
    token?: string;
    username?: string;
    password?: string;
  }) =>
    apiFetch<AuthStatus>("/api/auth", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => apiFetch<{ ok: boolean }>("/api/auth", { method: "DELETE" }),
};

export interface GetEntriesParams {
  status?: "unread" | "read" | "removed";
  starred?: boolean;
  category_id?: number;
  feed_id?: number;
  search?: string;
  published_after?: number;
  order?: "id" | "status" | "published_at" | "category_title" | "category_id";
  direction?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

export const minifluxApi = {
  getCategories: () =>
    apiFetch<MinifluxCategory[]>("/api/miniflux/v1/categories"),

  createCategory: (title: string) =>
    apiFetch<MinifluxCategory>("/api/miniflux/v1/categories", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),

  getFeeds: () => apiFetch<MinifluxFeed[]>("/api/miniflux/v1/feeds"),

  getFeedCounters: () =>
    apiFetch<MinifluxFeedCounters>("/api/miniflux/v1/feeds/counters"),

  getFeedIcon: (feedId: number) =>
    apiFetch<MinifluxIconData>(`/api/miniflux/v1/feeds/${feedId}/icon`),

  createFeed: (feedUrl: string, categoryId: number) =>
    apiFetch<{ feed_id: number }>("/api/miniflux/v1/feeds", {
      method: "POST",
      body: JSON.stringify({ feed_url: feedUrl, category_id: categoryId }),
    }),

  deleteFeed: (feedId: number) =>
    apiFetch<void>(`/api/miniflux/v1/feeds/${feedId}`, {
      method: "DELETE",
    }),

  refreshFeed: (feedId: number) =>
    apiFetch<void>(`/api/miniflux/v1/feeds/${feedId}/refresh`, {
      method: "PUT",
    }),

  refreshAllFeeds: () =>
    apiFetch<void>("/api/miniflux/v1/feeds/refresh", {
      method: "PUT",
    }),

  getEntries: (params: GetEntriesParams = {}, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.starred !== undefined)
      query.set("starred", String(params.starred));
    if (params.category_id !== undefined)
      query.set("category_id", String(params.category_id));
    if (params.feed_id !== undefined)
      query.set("feed_id", String(params.feed_id));
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.published_after !== undefined)
      query.set("published_after", String(params.published_after));
    query.set("order", params.order || "published_at");
    query.set("direction", params.direction || "desc");
    query.set("limit", String(params.limit ?? 50));
    if (params.offset) query.set("offset", String(params.offset));

    return apiFetch<MinifluxEntriesResponse>(
      `/api/miniflux/v1/entries?${query.toString()}`,
      { signal }
    );
  },

  updateEntriesStatus: (entryIds: number[], status: "read" | "unread") =>
    apiFetch<void>("/api/miniflux/v1/entries", {
      method: "PUT",
      body: JSON.stringify({ entry_ids: entryIds, status }),
    }),

  toggleBookmark: (entryId: number) =>
    apiFetch<void>(`/api/miniflux/v1/entries/${entryId}/bookmark`, {
      method: "PUT",
    }),

  fetchOriginalContent: (entryId: number) =>
    apiFetch<{ content: string; reading_time?: number }>(
      `/api/miniflux/v1/entries/${entryId}/fetch-content`
    ),

  markAllAsRead: (userId: number) =>
    apiFetch<void>(`/api/miniflux/v1/users/${userId}/mark-all-as-read`, {
      method: "PUT",
    }),

  markCategoryAsRead: (categoryId: number) =>
    apiFetch<void>(
      `/api/miniflux/v1/categories/${categoryId}/mark-all-as-read`,
      { method: "PUT" }
    ),

  markFeedAsRead: (feedId: number) =>
    apiFetch<void>(`/api/miniflux/v1/feeds/${feedId}/mark-all-as-read`, {
      method: "PUT",
    }),
};
