export interface MinifluxUser {
  id: number;
  username: string;
  is_admin: boolean;
  theme?: string;
  language?: string;
  timezone?: string;
  entry_sorting_direction?: "asc" | "desc";
}

export interface MinifluxCategory {
  id: number;
  title: string;
  user_id: number;
  hide_globally?: boolean;
}

export interface MinifluxFeedIcon {
  feed_id: number;
  icon_id: number;
}

export interface MinifluxFeed {
  id: number;
  user_id: number;
  title: string;
  site_url: string;
  feed_url: string;
  checked_at: string;
  parsing_error_count: number;
  parsing_error_message: string;
  category: MinifluxCategory;
  icon?: MinifluxFeedIcon;
  hide_globally?: boolean;
}

export interface MinifluxFeedCounters {
  reads: Record<string, number>;
  unreads: Record<string, number>;
}

export interface MinifluxEnclosure {
  id: number;
  user_id: number;
  entry_id: number;
  url: string;
  mime_type: string;
  size: number;
}

export interface MinifluxEntry {
  id: number;
  user_id: number;
  feed_id: number;
  status: "unread" | "read" | "removed";
  hash: string;
  title: string;
  url: string;
  comments_url?: string;
  published_at: string;
  created_at: string;
  changed_at: string;
  content: string;
  author: string;
  share_code?: string;
  starred: boolean;
  reading_time: number;
  enclosures?: MinifluxEnclosure[];
  feed: MinifluxFeed;
}

export interface MinifluxEntriesResponse {
  total: number;
  entries: MinifluxEntry[];
}

export interface MinifluxIconData {
  id: number;
  data: string; // e.g. "image/png;base64,..."
  mime_type: string;
}

export type ThemeMode = "pure" | "light" | "sepia" | "dark";
export type FontFamily = "sans" | "serif" | "mono";
export type ContentWidth = "narrow" | "medium" | "wide";
export type DefaultViewMode = "unread" | "today" | "all";

export interface ReaderSettings {
  theme: ThemeMode;
  fontFamily: FontFamily;
  fontSize: number;
  lineHeight: number;
  contentWidth: ContentWidth;
  reducedMotion: boolean;
  autoMarkRead: boolean;
  showExcerpt: boolean;
  showThumbnail: boolean;
  defaultView: DefaultViewMode;
  sortDirection: "desc" | "asc";
  pullToNext: boolean;
  autoRefreshMinutes: 0 | 5 | 15 | 30;
  pageSize: 30 | 50 | 100;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: "light",
  fontFamily: "serif",
  fontSize: 18,
  lineHeight: 1.85,
  contentWidth: "medium",
  reducedMotion: false,
  autoMarkRead: true,
  showExcerpt: true,
  showThumbnail: true,
  defaultView: "unread",
  sortDirection: "desc",
  pullToNext: true,
  autoRefreshMinutes: 0,
  pageSize: 50,
};

export type SmartViewType = "unread" | "today" | "starred" | "all";

export type ActiveView =
  | { type: SmartViewType; title: string }
  | { type: "category"; id: number; title: string }
  | { type: "feed"; id: number; title: string };
