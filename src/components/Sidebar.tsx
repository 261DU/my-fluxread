"use client";

import React, { useMemo, useState } from "react";
import {
  Inbox,
  Sun,
  Star,
  Layers,
  Plus,
  RefreshCw,
  ChevronRight,
  LogOut,
  Trash2,
  X,
  Settings,
} from "lucide-react";
import type {
  ActiveView,
  MinifluxCategory,
  MinifluxFeed,
  MinifluxFeedCounters,
  MinifluxUser,
  ThemeMode,
} from "@/types/miniflux";
import { FeedIcon } from "@/components/FeedIcon";

interface SidebarProps {
  user?: MinifluxUser;
  authSource?: "cookie" | "env";
  categories: MinifluxCategory[];
  feeds: MinifluxFeed[];
  counters: MinifluxFeedCounters;
  activeView: ActiveView;
  theme: ThemeMode;
  refreshing: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: ActiveView) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onOpenAddFeed: () => void;
  onOpenSettings: () => void;
  onRefreshAll: () => void;
  onRefreshFeed: (feedId: number) => void;
  onDeleteFeed: (feed: MinifluxFeed) => void;
  onLogout: () => void;
}

export function Sidebar({
  user,
  authSource,
  categories,
  feeds,
  counters,
  activeView,
  theme,
  refreshing,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  onChangeTheme,
  onOpenAddFeed,
  onOpenSettings,
  onRefreshAll,
  onRefreshFeed,
  onDeleteFeed,
  onLogout,
}: SidebarProps) {
  const [collapsedCats, setCollapsedCats] = useState<Record<number, boolean>>(
    {}
  );

  const totalUnread = useMemo(() => {
    return Object.values(counters.unreads || {}).reduce(
      (sum, n) => sum + (Number(n) || 0),
      0
    );
  }, [counters]);

  const groupedFeeds = useMemo(() => {
    const map = new Map<number, MinifluxFeed[]>();
    for (const cat of categories) {
      map.set(cat.id, []);
    }
    for (const feed of feeds) {
      const catId = feed.category?.id;
      if (catId !== undefined) {
        const list = map.get(catId) || [];
        list.push(feed);
        map.set(catId, list);
      }
    }
    return categories.map((cat) => {
      const catFeeds = (map.get(cat.id) || []).sort((a, b) =>
        a.title.localeCompare(b.title)
      );
      const unreadCount = catFeeds.reduce(
        (sum, f) => sum + (counters.unreads?.[String(f.id)] || 0),
        0
      );
      return { category: cat, feeds: catFeeds, unreadCount };
    });
  }, [categories, feeds, counters]);

  const toggleCategory = (id: number) => {
    setCollapsedCats((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelect = (view: ActiveView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const smartItems: {
    type: "unread" | "today" | "starred" | "all";
    title: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      type: "unread",
      title: "未读文章",
      icon: <Inbox className="w-4 h-4" />,
      badge: totalUnread,
    },
    {
      type: "today",
      title: "今日更新",
      icon: <Sun className="w-4 h-4" />,
    },
    {
      type: "starred",
      title: "我的收藏",
      icon: <Star className="w-4 h-4" />,
    },
    {
      type: "all",
      title: "全部文章",
      icon: <Layers className="w-4 h-4" />,
    },
  ];

  const content = (
    <aside className="flex flex-col h-full w-full md:w-64 shrink-0 bg-bg-secondary md:border-r border-border-subtle select-none md:safe-top safe-bottom rounded-t-2xl md:rounded-none overflow-hidden">
      {/* Mobile bottom-sheet drag handle */}
      <div className="pt-2.5 pb-1 flex justify-center md:hidden shrink-0">
        <div className="w-10 h-1 rounded-full bg-border-strong" />
      </div>
      {/* Top brand bar */}
      <div className="h-12 md:h-14 px-4 flex items-center justify-between border-b border-border-subtle shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl overflow-hidden tactile-surface p-0.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="my-fluxread"
              className="w-full h-full object-cover rounded-[9px]"
            />
          </div>
          <span className="font-serif font-semibold text-[17px] tracking-tight text-text-primary truncate">
            my-fluxread
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAddFeed}
            title="添加订阅源"
            className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRefreshAll}
            disabled={refreshing}
            title="刷新全部订阅"
            className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary md:hidden"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable navigation */}
      <div className="flex-1 overflow-y-auto touch-scroll px-2.5 py-3 space-y-5">
        {/* Smart Views */}
        <div className="space-y-0.5">
          {smartItems.map((item) => {
            const isActive = activeView.type === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() =>
                  handleSelect({ type: item.type, title: item.title })
                }
                className={`w-full flex items-center justify-between px-3 py-2.5 md:px-2.5 md:py-2 rounded-xl md:rounded-lg text-[14px] md:text-[13.5px] font-medium transition-all duration-150 active:scale-[0.98] ${
                  isActive
                    ? "tactile-pill-active text-accent border border-border-subtle"
                    : "text-text-secondary hover:bg-bg-tertiary/70 hover:text-text-primary border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.title}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                      isActive
                        ? "bg-accent text-white"
                        : "bg-bg-tertiary text-text-muted"
                    }`}
                  >
                    {item.badge > 999 ? "999+" : item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Categories & Feeds */}
        <div>
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              订阅源 ({feeds.length})
            </span>
          </div>

          <div className="space-y-1">
            {groupedFeeds.map(({ category, feeds: catFeeds, unreadCount }) => {
              const isCollapsed = Boolean(collapsedCats[category.id]);
              const isCatActive =
                activeView.type === "category" && activeView.id === category.id;

              return (
                <div key={category.id}>
                  <div
                    className={`group flex items-center justify-between rounded-lg transition-colors ${
                      isCatActive
                        ? "bg-accent-soft text-accent"
                        : "text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategory(category.id)}
                      className="p-1.5 text-text-muted hover:text-text-primary shrink-0"
                      aria-label="展开/折叠分类"
                    >
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isCollapsed ? "" : "rotate-90"
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSelect({
                          type: "category",
                          id: category.id,
                          title: category.title,
                        })
                      }
                      className="flex-1 flex items-center justify-between py-1.5 pr-2.5 text-left text-[13px] font-medium min-w-0"
                    >
                      <span className="truncate">{category.title}</span>
                      {unreadCount > 0 && (
                        <span className="text-[11px] text-text-muted tabular-nums ml-2 shrink-0">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {!isCollapsed && catFeeds.length > 0 && (
                    <div className="ml-3 pl-2.5 mt-0.5 border-l border-border-subtle space-y-0.5 animate-fade-in">
                      {catFeeds.map((feed) => {
                        const feedUnread =
                          counters.unreads?.[String(feed.id)] || 0;
                        const isFeedActive =
                          activeView.type === "feed" &&
                          activeView.id === feed.id;

                        return (
                          <div
                            key={feed.id}
                            className={`group flex items-center rounded-lg transition-colors ${
                              isFeedActive
                                ? "bg-accent-soft text-accent"
                                : "text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleSelect({
                                  type: "feed",
                                  id: feed.id,
                                  title: feed.title,
                                })
                              }
                              className="flex-1 flex items-center gap-2.5 md:gap-2 px-2 py-2.5 md:py-1.5 text-left text-[14px] md:text-[13px] min-w-0"
                            >
                              <FeedIcon
                                feedId={feed.id}
                                hasIcon={Boolean(feed.icon?.icon_id)}
                                size={15}
                              />
                              <span
                                className={`truncate ${
                                  feedUnread > 0 ? "font-medium" : "font-normal"
                                }`}
                              >
                                {feed.title}
                              </span>
                            </button>

                            <div className="flex items-center pr-1.5 shrink-0">
                              <div className="hidden group-hover:flex items-center gap-0.5 mr-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRefreshFeed(feed.id);
                                  }}
                                  title="刷新此源"
                                  className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-bg-primary"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteFeed(feed);
                                  }}
                                  title="取消订阅"
                                  className="p-1 rounded text-text-muted hover:text-red-500 hover:bg-bg-primary"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              {feedUnread > 0 && (
                                <span className="text-[11px] text-text-muted tabular-nums px-1">
                                  {feedUnread}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer: Theme & User */}
      <div className="p-3 border-t border-border-subtle space-y-2.5 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl tactile-inset">
          {(
            [
              { id: "pure", label: "纯白" },
              { id: "light", label: "浅色" },
              { id: "sepia", label: "暖纸" },
              { id: "dark", label: "深色" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTheme(t.id)}
              className={`flex items-center justify-center py-1.5 rounded-lg text-[11px] font-medium transition-all active:scale-95 ${
                theme === t.id
                  ? "tactile-pill-active text-text-primary"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-full bg-accent-soft text-accent text-xs font-bold flex items-center justify-center shrink-0 uppercase">
              {user?.username?.[0] || "M"}
            </div>
            <span className="text-xs text-text-secondary truncate">
              {user?.username || "Miniflux"}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenSettings();
              }}
              title="偏好设置"
              className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            {authSource === "cookie" && (
              <button
                type="button"
                onClick={onLogout}
                title="退出登录"
                className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block h-full">{content}</div>

      {/* Mobile bottom sheet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden flex items-end"
          onClick={onCloseMobile}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-fade-in" />
          <div
            className="relative z-10 w-full h-[82dvh] shadow-2xl animate-slide-up-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
}
