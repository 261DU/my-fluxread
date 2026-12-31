"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { FeedIconScope } from "@/components/FeedIcon";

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
  const [hasMore, setHasMore] = useState(false);
  const [updatingEntries, setUpdatingEntries] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [entryRevision, setEntryRevision] = useState(0);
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
  const entryRequest = useRef<{ controller: AbortController; append: boolean } | null>(null);
  const pagination = useRef({ offset: 0, total: 0, serverIds: new Set<number>() });
  const pendingEntryUpdates = useRef(new Set<number>());
  const bulkUpdate = useRef(false);
  const sidebarRequest = useRef(0);
  const unreadUpdates = useRef(0);
  const sessionEpoch = useRef(0);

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
      .catch(() => setAuth({ authenticated: false, error: "无法读取 FluxRead 登录配置，请刷新后重试" }));
  }, []);

  const loadSidebarData = useCallback(async () => {
    const request = ++sidebarRequest.current;
    const unreadVersion = unreadUpdates.current;
    const [cats, feedList, feedCounters] = await Promise.all([
      minifluxApi.getCategories(),
      minifluxApi.getFeeds(),
      minifluxApi.getFeedCounters(),
    ]);
    if (sidebarRequest.current !== request) return;
    setCategories(cats);
    setFeeds(feedList);
    if (unreadUpdates.current === unreadVersion) setCounters(feedCounters);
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

  const currentQuery = useRef<typeof buildEntryParams | null>(null);

  const loadEntries = useCallback(
    async (reset = true) => {
      if (currentQuery.current !== buildEntryParams) return false;
      if (!reset && (entryRequest.current || pendingEntryUpdates.current.size || bulkUpdate.current)) return false;
      entryRequest.current?.controller.abort();
      const controller = new AbortController();
      const request = { controller, append: !reset };
      entryRequest.current = request;
      const { signal } = controller;
      const isCurrent = () => !signal.aborted && currentQuery.current === buildEntryParams;
      setLoadingEntries(reset);
      setLoadingMore(!reset);

      try {
        const { search, ...params } = buildEntryParams();
        const currentPage = pagination.current;
        const offset = reset ? 0 : currentPage.offset;
        const serverPage = minifluxApi.getEntries({ ...params, search, offset }, signal);
        const localPage = search && reset
          ? minifluxApi.getEntries({ ...params, direction: "desc", limit: 100 }, signal)
          : Promise.resolve(undefined);
        const [remote, local] = await Promise.allSettled([serverPage, localPage]);
        if (!isCurrent()) return false;
        if (remote.status === "rejected" && (local.status === "rejected" || !local.value)) {
          throw remote.reason;
        }
        if (remote.status === "rejected") showToast("全文搜索暂不可用，当前显示近期匹配");
        if (local.status === "rejected") showToast("近期匹配暂不可用，当前显示全文搜索结果");

        const remoteEntries = remote.status === "fulfilled" ? remote.value.entries || [] : [];
        const keywords = search?.toLowerCase().split(/\s+/) || [];
        const localEntries = local.status === "fulfilled" ? local.value?.entries || [] : [];
        const localMatches = localEntries.filter((entry) => {
          const text = [
            entry.title, entry.feed?.title, entry.author, extractPlainText(entry.content || "", 2000),
          ].join(" ").toLowerCase();
          return keywords.every((keyword) => text.includes(keyword));
        });

        const serverIds = reset ? new Set<number>() : new Set(currentPage.serverIds);
        for (const entry of remoteEntries) serverIds.add(entry.id);
        const nextOffset = offset + remoteEntries.length;
        const total = remote.status === "fulfilled" ? remote.value.total || 0 : 0;
        pagination.current = { offset: nextOffset, serverIds, total };
        setHasMore(remote.status === "rejected" || (remoteEntries.length > 0 && nextOffset < total));
        setTotalEntries(total);
        setEntries((previous) => {
          const merged = new Map<number, MinifluxEntry>();
          if (!reset) for (const entry of previous) merged.set(entry.id, entry);
          for (const entry of localMatches) merged.set(entry.id, entry);
          for (const entry of remoteEntries) merged.set(entry.id, entry);
          const list = [...merged.values()];
          return search ? list.sort((a, b) => {
            const comparison = Date.parse(a.published_at) - Date.parse(b.published_at) || a.id - b.id;
            return params.direction === "asc" ? comparison : -comparison;
          }) : list;
        });
        return true;
      } catch (err) {
        if (isCurrent()) showToast(err instanceof Error ? err.message : "加载文章失败");
        return false;
      } finally {
        if (entryRequest.current === request) {
          entryRequest.current = null;
          setLoadingEntries(false);
          setLoadingMore(false);
        }
      }
    },
    [buildEntryParams, showToast]
  );

  // A changed query invalidates both a reset and any in-flight append.
  useLayoutEffect(() => {
    if (!auth?.authenticated) return;
    currentQuery.current = buildEntryParams;
    pagination.current = { offset: 0, total: 0, serverIds: new Set() };
    setSelectedEntryId(null);
    setEntries([]);
    setTotalEntries(0);
    setHasMore(false);
    void loadEntries();

    return () => {
      currentQuery.current = null;
      entryRequest.current?.controller.abort();
    };
  }, [auth?.authenticated, buildEntryParams, entryRevision, loadEntries]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    loadSidebarData().catch((err) => {
      showToast(err instanceof Error ? err.message : "加载订阅列表失败");
    });
  }, [auth, loadSidebarData, showToast]);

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
    unreadUpdates.current++;
    setCounters((prev) => {
      const key = String(feedId);
      const nextVal = Math.max(0, (prev.unreads?.[key] || 0) + delta);
      return { ...prev, unreads: { ...prev.unreads, [key]: nextVal } };
    });
  }, []);

  const updateEntry = useCallback(async (
    entry: MinifluxEntry,
    change: { status: "read" | "unread" } | { starred: boolean },
  ) => {
    if (bulkUpdate.current || pendingEntryUpdates.current.has(entry.id)) return;
    pendingEntryUpdates.current.add(entry.id);
    setUpdatingEntries(true);
    if (entryRequest.current?.append) entryRequest.current.controller.abort();

    const epoch = sessionEpoch.current;
    const queryAtStart = currentQuery.current;
    const pageAtStart = pagination.current;
    const isStatusChange = "status" in change;
    const unreadDelta = isStatusChange ? Number(change.status === "unread") - Number(entry.status === "unread") : 0;
    const membershipDelta = isStatusChange
      ? (buildEntryParams().status === "unread" ? unreadDelta : 0)
      : (activeView.type === "starred" ? Number(change.starred) - Number(entry.starred) : 0);
    const patchEntry = (patch: Partial<MinifluxEntry>) => {
      setEntries((previous) => previous.map((item) => item.id === entry.id ? { ...item, ...patch } : item));
    };
    patchEntry(change);
    if (unreadDelta) adjustUnreadCounter(entry.feed_id, unreadDelta);
    try {
      if (isStatusChange) {
        await minifluxApi.updateEntriesStatus([entry.id], change.status);
      } else {
        await minifluxApi.toggleBookmark(entry.id);
      }
      if (epoch !== sessionEpoch.current) return;
      if (unreadDelta) unreadUpdates.current++;
      if (queryAtStart === currentQuery.current && pageAtStart === pagination.current) {
        if (membershipDelta && pageAtStart.serverIds.has(entry.id)) {
          pageAtStart.offset = Math.max(0, pageAtStart.offset + membershipDelta);
          pageAtStart.total = Math.max(0, pageAtStart.total + membershipDelta);
          setTotalEntries(pageAtStart.total);
          setHasMore(pageAtStart.offset < pageAtStart.total);
        }
      } else if (currentQuery.current) {
        // A newer query could have overlapped the write.
        setEntryRevision((revision) => revision + 1);
      }
    } catch (err) {
      if (epoch !== sessionEpoch.current) return;
      if (queryAtStart === currentQuery.current && pageAtStart === pagination.current) {
        patchEntry(isStatusChange ? { status: entry.status } : { starred: entry.starred });
      }
      if (unreadDelta) adjustUnreadCounter(entry.feed_id, -unreadDelta);
      showToast(err instanceof Error ? err.message : "文章状态更新失败");
    } finally {
      if (epoch === sessionEpoch.current) {
        pendingEntryUpdates.current.delete(entry.id);
        setUpdatingEntries(pendingEntryUpdates.current.size > 0);
      }
    }
  }, [activeView.type, adjustUnreadCounter, buildEntryParams, showToast]);

  const handleSelectEntry = useCallback(
    (entry: MinifluxEntry) => {
      if (selectedEntryId === null && window.innerWidth < 768 && !window.history.state?.fluxreadArticle) {
        window.history.pushState({ ...window.history.state, fluxreadArticle: entry.id }, "");
      }
      setSelectedEntryId(entry.id);
      if (settings.autoMarkRead && entry.status === "unread") {
        void updateEntry(entry, { status: "read" });
      }
    },
    [selectedEntryId, settings.autoMarkRead, updateEntry]
  );

  // Support mobile browser/swipe Back button to return to article list
  useEffect(() => {
    const onPopState = () => setSelectedEntryId(null);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleBackMobile = useCallback(() => {
    if (window.history.state?.fluxreadArticle) window.history.back();
    else setSelectedEntryId(null);
  }, []);

  const handleToggleRead = useCallback((entry: MinifluxEntry) => {
    return updateEntry(entry, { status: entry.status === "unread" ? "read" : "unread" });
  }, [updateEntry]);

  const handleToggleStar = useCallback((entry: MinifluxEntry) => {
    return updateEntry(entry, { starred: !entry.starred });
  }, [updateEntry]);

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

  const filteredBulkRead = Boolean(debouncedSearch.trim()) ||
    activeView.type === "today" || activeView.type === "starred";
  const markReadLabel = filteredBulkRead
    ? "将已加载的未读文章标为已读"
    : activeView.type === "feed" || activeView.type === "category"
      ? `将「${activeView.title}」全部标为已读`
      : "将账号全部文章标为已读";

  const handleMarkAllRead = useCallback(async () => {
    if (bulkUpdate.current || pendingEntryUpdates.current.size || entryRequest.current ||
      searchQuery.trim() !== debouncedSearch.trim()) return;
    const unreadIds = entries.filter((entry) => entry.status === "unread").map((entry) => entry.id);
    if (filteredBulkRead && !unreadIds.length) return;
    if (!window.confirm(filteredBulkRead ? `将已加载的 ${unreadIds.length} 篇未读文章标为已读？` : `${markReadLabel}？`)) return;

    bulkUpdate.current = true;
    setMarkingAllRead(true);
    const epoch = sessionEpoch.current;
    const queryAtStart = currentQuery.current;
    try {
      if (filteredBulkRead) {
        for (let offset = 0; offset < unreadIds.length; offset += 100) {
          if (epoch !== sessionEpoch.current) return;
          await minifluxApi.updateEntriesStatus(unreadIds.slice(offset, offset + 100), "read");
        }
      } else if (activeView.type === "feed") {
        await minifluxApi.markFeedAsRead(activeView.id);
      } else if (activeView.type === "category") {
        await minifluxApi.markCategoryAsRead(activeView.id);
      } else if (auth?.user?.id) {
        await minifluxApi.markAllAsRead(auth.user.id);
      } else {
        throw new Error("无法确定当前登录用户");
      }
      if (epoch === sessionEpoch.current) {
        showToast(filteredBulkRead ? `已将 ${unreadIds.length} 篇文章标为已读` : "已全部标为已读");
      }
    } catch (err) {
      if (epoch === sessionEpoch.current) showToast(err instanceof Error ? err.message : "操作失败");
    } finally {
      if (epoch === sessionEpoch.current) {
        if (currentQuery.current === queryAtStart) {
          setSelectedEntryId(null);
          await loadEntries();
        } else if (currentQuery.current) {
          setEntryRevision((revision) => revision + 1);
        }
        if (epoch === sessionEpoch.current) {
          bulkUpdate.current = false;
          setMarkingAllRead(false);
          await loadSidebarData().catch(() => showToast("未能刷新订阅未读数"));
        }
      }
    }
  }, [activeView, auth?.user?.id, debouncedSearch, entries, filteredBulkRead, loadEntries, loadSidebarData, markReadLabel, searchQuery, showToast]);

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
    try {
      await authApi.logout();
      sessionEpoch.current++;
      currentQuery.current = null;
      entryRequest.current?.controller.abort();
      pendingEntryUpdates.current.clear();
      bulkUpdate.current = false;
      setUpdatingEntries(false);
      setMarkingAllRead(false);
      setSettingsOpen(false);
      setAddModalOpen(false);
      sidebarRequest.current++;
      setEntries([]);
      setFeeds([]);
      setCategories([]);
      setCounters({ reads: {}, unreads: {} });
      setSelectedEntryId(null);
      const status = await authApi.getStatus();
      setAuth(status);
      setEntryRevision((revision) => revision + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "退出登录失败");
    }
  }, [showToast]);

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
      if (e.defaultPrevented || e.isComposing || document.querySelector("dialog[open]")) return;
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
        configuredUrls={auth.configuredUrls}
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
    <FeedIconScope key={JSON.stringify([auth.source, auth.serverUrl, auth.user?.id])}>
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
          hasMore={hasMore}
          searching={Boolean(debouncedSearch.trim())}
          selectedEntryId={selectedEntryId}
          onlyUnread={onlyUnread}
          showExcerpt={settings.showExcerpt}
          showThumbnail={settings.showThumbnail}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          loading={loadingEntries}
          loadingMore={loadingMore}
          updatingEntries={updatingEntries || markingAllRead}
          markReadLabel={markReadLabel}
          markReadDisabled={loadingEntries || loadingMore || updatingEntries || markingAllRead ||
            searchQuery.trim() !== debouncedSearch.trim() ||
            (filteredBulkRead && !entries.some((entry) => entry.status === "unread"))}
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
          <div role="status" className="fixed bottom-20 md:bottom-5 left-1/2 z-50 px-4 py-2 rounded-full bg-text-primary text-bg-primary text-xs font-medium shadow-lg pointer-events-none whitespace-nowrap animate-toast-in">
            {toast}
          </div>
        )}
      </div>
    </FeedIconScope>
  );
}
