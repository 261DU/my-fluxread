"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { authApi, minifluxApi, type AuthStatus } from "@/lib/api";
import {
  DEFAULT_READER_SETTINGS,
  type ActiveView,
  type MinifluxCategory,
  type MinifluxEntry,
  type MinifluxFeed,
  type MinifluxFeedCounters,
  type ReaderSettings,
} from "@/types/miniflux";
import { extractPlainText, getStartOfTodayUnix } from "@/lib/format";
import { LoginScreen } from "@/components/LoginScreen";
import { Sidebar } from "@/components/Sidebar";
import { ArticleList } from "@/components/ArticleList";
import { ArticleReader } from "@/components/ArticleReader";
import { AddFeedModal } from "@/components/AddFeedModal";
import { SettingsModal } from "@/components/SettingsModal";
import { LoadingScreen } from "@/components/LoadingScreen";

const SETTINGS_STORAGE_KEY = "fluxread_reader_settings_v2";

export function ReaderApp() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );

  const [categories, setCategories] = useState<MinifluxCategory[]>([]);
  const [feeds, setFeeds] = useState<MinifluxFeed[]>([]);
  const [counters, setCounters] = useState<MinifluxFeedCounters>({
    reads: {},
    unreads: {},
  });

  const [activeView, setActiveView] = useState<ActiveView>({
    type: "unread",
    title: "未读文章",
  });
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [entries, setEntries] = useState<MinifluxEntry[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(null);

  const [loadingEntries, setLoadingEntries] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchingFull, setFetchingFull] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Load persisted reader settings
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const merged: ReaderSettings = {
          ...DEFAULT_READER_SETTINGS,
          ...JSON.parse(saved),
        };
        setSettings(merged);
        if (merged.defaultView === "today") {
          setActiveView({ type: "today", title: "今日更新" });
        } else if (merged.defaultView === "all") {
          setActiveView({ type: "all", title: "全部文章" });
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Apply theme & motion attributes to <html> and persist settings
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme);
    document.documentElement.setAttribute(
      "data-reduced-motion",
      settings.reducedMotion ? "true" : "false"
    );
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Check authentication on mount
  useEffect(() => {
    authApi
      .getStatus()
      .then((status) => setAuth(status))
      .catch(() => setAuth({ authenticated: false }));
  }, []);

  const loadSidebarData = useCallback(async () => {
    const [cats, feedList, feedCounters] = await Promise.all([
      minifluxApi.getCategories(),
      minifluxApi.getFeeds(),
      minifluxApi.getFeedCounters(),
    ]);
    setCategories(cats);
    setFeeds(feedList);
    setCounters(feedCounters);
  }, []);

  const buildEntryParams = useCallback(
    (offset = 0) => {
      const params: Parameters<typeof minifluxApi.getEntries>[0] = {
        limit: settings.pageSize,
        offset,
        order: "published_at",
        direction: settings.sortDirection,
      };

      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }

      if (activeView.type === "unread") {
        params.status = "unread";
      } else if (activeView.type === "today") {
        params.published_after = getStartOfTodayUnix();
        if (onlyUnread) params.status = "unread";
      } else if (activeView.type === "starred") {
        params.starred = true;
      } else if (activeView.type === "all") {
        if (onlyUnread) params.status = "unread";
      } else if (activeView.type === "category") {
        params.category_id = activeView.id;
        if (onlyUnread) params.status = "unread";
      } else if (activeView.type === "feed") {
        params.feed_id = activeView.id;
        if (onlyUnread) params.status = "unread";
      }

      return params;
    },
    [activeView, onlyUnread, debouncedSearch, settings.pageSize, settings.sortDirection]
  );

  const loadEntries = useCallback(
    async (reset = true) => {
      if (reset) {
        setLoadingEntries(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const trimmedSearch = debouncedSearch.trim();

        // Hybrid search: Miniflux uses PostgreSQL FTS which doesn't segment Chinese/CJK
        // or partial substrings well. Combine server search with client-side substring
        // matching over recent entries in the current view.
        if (trimmedSearch && reset) {
          const baseParams = buildEntryParams(0);
          const { search: _ignored, ...noSearchParams } = baseParams;
          const keywords = trimmedSearch
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);

          const [ftsRes, recentRes] = await Promise.all([
            minifluxApi
              .getEntries({ ...baseParams, limit: 100, offset: 0 })
              .catch(() => ({ total: 0, entries: [] as MinifluxEntry[] })),
            minifluxApi.getEntries({
              ...noSearchParams,
              limit: 250,
              offset: 0,
            }),
          ]);

          const matchedLocal = (recentRes.entries || []).filter((entry) => {
            const haystack = [
              entry.title || "",
              entry.feed?.title || "",
              entry.author || "",
              extractPlainText(entry.content || "", 2000),
            ]
              .join(" ")
              .toLowerCase();
            return keywords.every((kw) => haystack.includes(kw));
          });

          const mergedMap = new Map<number, MinifluxEntry>();
          for (const e of matchedLocal) mergedMap.set(e.id, e);
          for (const e of ftsRes.entries || []) {
            if (!mergedMap.has(e.id)) mergedMap.set(e.id, e);
          }

          const merged = Array.from(mergedMap.values()).sort((a, b) => {
            const ta = new Date(a.published_at).getTime();
            const tb = new Date(b.published_at).getTime();
            return settings.sortDirection === "asc" ? ta - tb : tb - ta;
          });

          setEntries(merged);
          setTotalEntries(merged.length);
          return;
        }

        const offset = reset ? 0 : entries.length;
        const res = await minifluxApi.getEntries(buildEntryParams(offset));
        if (reset) {
          setEntries(res.entries || []);
        } else {
          setEntries((prev) => [...prev, ...(res.entries || [])]);
        }
        setTotalEntries(res.total || 0);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "加载文章失败");
      } finally {
        setLoadingEntries(false);
        setLoadingMore(false);
      }
    },
    [
      buildEntryParams,
      debouncedSearch,
      entries.length,
      settings.sortDirection,
      showToast,
    ]
  );

  // Initial load once authenticated
  useEffect(() => {
    if (!auth?.authenticated) return;
    loadSidebarData().catch((err) => {
      showToast(err instanceof Error ? err.message : "加载订阅列表失败");
    });
  }, [auth?.authenticated, loadSidebarData, showToast]);

  // Reload entries whenever view/filter/search/sort/pageSize changes
  useEffect(() => {
    if (!auth?.authenticated) return;
    setSelectedEntryId(null);
    loadEntries(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    auth?.authenticated,
    activeView,
    onlyUnread,
    debouncedSearch,
    settings.sortDirection,
    settings.pageSize,
  ]);

  // Background auto-refresh counters on interval
  useEffect(() => {
    if (!auth?.authenticated || !settings.autoRefreshMinutes) return;
    const ms = settings.autoRefreshMinutes * 60 * 1000;
    const timer = setInterval(() => {
      loadSidebarData().catch(() => {});
    }, ms);
    return () => clearInterval(timer);
  }, [auth?.authenticated, settings.autoRefreshMinutes, loadSidebarData]);

  const adjustUnreadCounter = useCallback((feedId: number, delta: number) => {
    setCounters((prev) => {
      const key = String(feedId);
      const nextVal = Math.max(0, (prev.unreads?.[key] || 0) + delta);
      return {
        ...prev,
        unreads: {
          ...prev.unreads,
          [key]: nextVal,
        },
      };
    });
  }, []);

  const handleSelectEntry = useCallback(
    async (entry: MinifluxEntry) => {
      const wasEmpty = selectedEntryId === null;
      setSelectedEntryId(entry.id);
      if (wasEmpty && typeof window !== "undefined" && window.innerWidth < 768) {
        window.history.pushState({ fluxreadArticle: entry.id }, "");
      }
      if (settings.autoMarkRead && entry.status === "unread") {
        setEntries((prev) =>
          prev.map((e) => (e.id === entry.id ? { ...e, status: "read" } : e))
        );
        adjustUnreadCounter(entry.feed_id, -1);
        try {
          await minifluxApi.updateEntriesStatus([entry.id], "read");
        } catch {
          // Revert on error
          setEntries((prev) =>
            prev.map((e) =>
              e.id === entry.id ? { ...e, status: "unread" } : e
            )
          );
          adjustUnreadCounter(entry.feed_id, 1);
        }
      }
    },
    [adjustUnreadCounter, selectedEntryId, settings.autoMarkRead]
  );

  // Support mobile browser/swipe Back button to return to article list
  useEffect(() => {
    function onPopState() {
      setSelectedEntryId(null);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleBackMobile = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.history.state &&
      "fluxreadArticle" in window.history.state
    ) {
      window.history.back();
    } else {
      setSelectedEntryId(null);
    }
  }, []);

  const handleToggleRead = useCallback(
    async (entry: MinifluxEntry) => {
      const nextStatus = entry.status === "unread" ? "read" : "unread";
      const delta = nextStatus === "read" ? -1 : 1;

      setEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, status: nextStatus } : e))
      );
      adjustUnreadCounter(entry.feed_id, delta);

      try {
        await minifluxApi.updateEntriesStatus([entry.id], nextStatus);
      } catch (err) {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, status: entry.status } : e
          )
        );
        adjustUnreadCounter(entry.feed_id, -delta);
        showToast(err instanceof Error ? err.message : "状态更新失败");
      }
    },
    [adjustUnreadCounter, showToast]
  );

  const handleToggleStar = useCallback(
    async (entry: MinifluxEntry) => {
      const nextStar = !entry.starred;
      setEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, starred: nextStar } : e))
      );
      try {
        await minifluxApi.toggleBookmark(entry.id);
      } catch (err) {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, starred: entry.starred } : e
          )
        );
        showToast(err instanceof Error ? err.message : "收藏操作失败");
      }
    },
    [showToast]
  );

  const handleFetchFullContent = useCallback(
    async (entry: MinifluxEntry) => {
      setFetchingFull(true);
      try {
        const res = await minifluxApi.fetchOriginalContent(entry.id);
        if (res?.content) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === entry.id
                ? {
                    ...e,
                    content: res.content,
                    reading_time: res.reading_time ?? e.reading_time,
                  }
                : e
            )
          );
          showToast("已抓取原文全文");
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "抓取原文失败");
      } finally {
        setFetchingFull(false);
      }
    },
    [showToast]
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      if (activeView.type === "feed") {
        await minifluxApi.markFeedAsRead(activeView.id);
      } else if (activeView.type === "category") {
        await minifluxApi.markCategoryAsRead(activeView.id);
      } else if (auth?.user?.id) {
        await minifluxApi.markAllAsRead(auth.user.id);
      }
      setEntries((prev) => prev.map((e) => ({ ...e, status: "read" })));
      await loadSidebarData();
      showToast("已全部标为已读");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "操作失败");
    }
  }, [activeView, auth?.user?.id, loadSidebarData, showToast]);

  const handleRefreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await minifluxApi.refreshAllFeeds();
      await Promise.all([loadSidebarData(), loadEntries(true)]);
      showToast("已触发全部订阅刷新");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "刷新失败");
    } finally {
      setRefreshing(false);
    }
  }, [loadSidebarData, loadEntries, showToast]);

  const handleRefreshFeed = useCallback(
    async (feedId: number) => {
      try {
        await minifluxApi.refreshFeed(feedId);
        await Promise.all([loadSidebarData(), loadEntries(true)]);
        showToast("订阅源已刷新");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "刷新失败");
      }
    },
    [loadSidebarData, loadEntries, showToast]
  );

  const handleDeleteFeed = useCallback(
    async (feed: MinifluxFeed) => {
      if (!window.confirm(`确定要取消订阅「${feed.title}」吗？`)) return;
      try {
        await minifluxApi.deleteFeed(feed.id);
        if (activeView.type === "feed" && activeView.id === feed.id) {
          setActiveView({ type: "unread", title: "未读文章" });
        }
        await loadSidebarData();
        showToast(`已取消订阅「${feed.title}」`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "删除失败");
      }
    },
    [activeView, loadSidebarData, showToast]
  );

  const handleLogout = useCallback(async () => {
    await authApi.logout();
    const status = await authApi.getStatus();
    setAuth(status);
  }, []);

  const selectedIndex = entries.findIndex((e) => e.id === selectedEntryId);
  const selectedEntry = selectedIndex >= 0 ? entries[selectedIndex] : null;
  const hasPrev = selectedIndex > 0;
  const hasNext = selectedIndex >= 0 && selectedIndex < entries.length - 1;
  const nextEntryTitle = hasNext ? entries[selectedIndex + 1]?.title : undefined;

  const goPrev = useCallback(() => {
    if (selectedIndex > 0) {
      handleSelectEntry(entries[selectedIndex - 1]);
    }
  }, [entries, handleSelectEntry, selectedIndex]);

  const goNext = useCallback(() => {
    if (selectedIndex === -1 && entries.length > 0) {
      handleSelectEntry(entries[0]);
    } else if (selectedIndex >= 0 && selectedIndex < entries.length - 1) {
      handleSelectEntry(entries[selectedIndex + 1]);
    }
  }, [entries, handleSelectEntry, selectedIndex]);

  // Global keyboard shortcuts
  useEffect(() => {
    if (!auth?.authenticated) return;

    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "j") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "k") {
        e.preventDefault();
        goNext();
      } else if (e.key === "m" && selectedEntry) {
        e.preventDefault();
        handleToggleRead(selectedEntry);
      } else if (e.key === "s" && selectedEntry) {
        e.preventDefault();
        handleToggleStar(selectedEntry);
      } else if (e.key === "v" && selectedEntry?.url) {
        e.preventDefault();
        window.open(selectedEntry.url, "_blank", "noopener,noreferrer");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    auth?.authenticated,
    goNext,
    goPrev,
    handleToggleRead,
    handleToggleStar,
    selectedEntry,
  ]);

  // Initial auth loading screen
  if (auth === null) {
    return <LoadingScreen />;
  }

  if (!auth.authenticated) {
    return (
      <LoginScreen
        envUrlHint={auth.envUrlHint}
        initialError={auth.error}
        onSuccess={(status) => setAuth(status)}
      />
    );
  }

  const totalUnread = Object.values(counters.unreads || {}).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-bg-primary text-text-primary">
      <Sidebar
        user={auth.user}
        authSource={auth.source}
        categories={categories}
        feeds={feeds}
        counters={counters}
        activeView={activeView}
        theme={settings.theme}
        refreshing={refreshing}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectView={setActiveView}
        onChangeTheme={(theme) => updateSettings({ theme })}
        onOpenAddFeed={() => setAddModalOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onRefreshAll={handleRefreshAll}
        onRefreshFeed={handleRefreshFeed}
        onDeleteFeed={handleDeleteFeed}
        onLogout={handleLogout}
      />

      <ArticleList
        activeView={activeView}
        totalUnread={totalUnread}
        entries={entries}
        total={totalEntries}
        selectedEntryId={selectedEntryId}
        onlyUnread={onlyUnread}
        showExcerpt={settings.showExcerpt}
        showThumbnail={settings.showThumbnail}
        searchQuery={searchQuery}
        searchInputRef={searchInputRef}
        loading={loadingEntries}
        loadingMore={loadingMore}
        onSelectView={setActiveView}
        onToggleOnlyUnread={() => setOnlyUnread((v) => !v)}
        onSearchChange={setSearchQuery}
        onSelectEntry={handleSelectEntry}
        onMarkAllRead={handleMarkAllRead}
        onLoadMore={() => loadEntries(false)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ArticleReader
        entry={selectedEntry}
        settings={settings}
        fetchingFull={fetchingFull}
        hasPrev={hasPrev}
        hasNext={hasNext}
        nextEntryTitle={nextEntryTitle}
        onUpdateSettings={updateSettings}
        onBackMobile={handleBackMobile}
        onToggleRead={handleToggleRead}
        onToggleStar={handleToggleStar}
        onFetchFullContent={handleFetchFullContent}
        onPrev={goPrev}
        onNext={goNext}
      />

      <AddFeedModal
        open={addModalOpen}
        categories={categories}
        onClose={() => setAddModalOpen(false)}
        onAdded={async () => {
          await Promise.all([loadSidebarData(), loadEntries(true)]);
          showToast("订阅添加成功");
        }}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        user={auth.user}
        serverUrl={auth.serverUrl}
        authSource={auth.source}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onResetSettings={() => {
          setSettings(DEFAULT_READER_SETTINGS);
          showToast("已恢复全部默认设置");
        }}
        onLogout={handleLogout}
      />

      {/* Subtle floating toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 z-50 px-4 py-2 rounded-full bg-text-primary text-bg-primary text-xs font-medium shadow-lg pointer-events-none whitespace-nowrap animate-toast-in">
          {toast}
        </div>
      )}
    </div>
  );
}
