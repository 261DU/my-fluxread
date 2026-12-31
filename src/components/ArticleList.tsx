"use client";

import React, { useRef, useState } from "react";
import {
  Search,
  CheckCheck,
  Star,
  X,
  Loader2,
  Inbox,
  Sun,
  Rss,
  Settings,
} from "lucide-react";
import { ScrollTopButton } from "@/components/ScrollTopButton";
import type { ActiveView, MinifluxEntry } from "@/types/miniflux";
import {
  extractFirstImage,
  extractPlainText,
  formatRelativeTime,
} from "@/lib/format";
import { FeedIcon } from "@/components/FeedIcon";

interface ArticleListProps {
  activeView: ActiveView;
  totalUnread: number;
  entries: MinifluxEntry[];
  total: number;
  hasMore: boolean;
  searching: boolean;
  selectedEntryId: number | null;
  onlyUnread: boolean;
  showExcerpt: boolean;
  showThumbnail: boolean;
  searchQuery: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  loading: boolean;
  loadingMore: boolean;
  updatingEntries: boolean;
  markReadLabel: string;
  markReadDisabled: boolean;
  onSelectView: (view: ActiveView) => void;
  onToggleOnlyUnread: () => void;
  onSearchChange: (q: string) => void;
  onSelectEntry: (entry: MinifluxEntry) => void;
  onMarkAllRead: () => void;
  onLoadMore: () => void;
  onOpenMobileSidebar: () => void;
  onOpenSettings: () => void;
}

export function ArticleList({
  activeView,
  totalUnread,
  entries,
  total,
  hasMore,
  searching,
  selectedEntryId,
  onlyUnread,
  showExcerpt,
  showThumbnail,
  searchQuery,
  searchInputRef,
  loading,
  loadingMore,
  updatingEntries,
  markReadLabel,
  markReadDisabled,
  onSelectView,
  onToggleOnlyUnread,
  onSearchChange,
  onSelectEntry,
  onMarkAllRead,
  onLoadMore,
  onOpenMobileSidebar,
  onOpenSettings,
}: ArticleListProps) {
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const showUnreadToggle =
    activeView.type !== "unread" && activeView.type !== "starred";

  function handleListScroll() {
    const el = listScrollRef.current;
    if (!el) return;
    setShowScrollTop(el.scrollTop > 280);
  }

  function scrollListToTop() {
    listScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section
      className={`relative flex flex-col h-full w-full md:w-[340px] lg:w-[380px] shrink-0 bg-bg-primary border-r border-border-subtle ${
        selectedEntryId !== null ? "hidden md:flex" : "flex"
      }`}
    >
      {/* Header */}
      <div className="px-3.5 pt-3 pb-2.5 border-b border-border-subtle space-y-2.5 shrink-0 safe-top">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-serif font-semibold text-[18px] md:text-[17px] tracking-tight text-text-primary truncate">
              {activeView.title}
            </h2>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full tactile-inset text-text-muted tabular-nums shrink-0">
              {searching ? entries.length : total}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showUnreadToggle && (
              <button
                type="button"
                onClick={onToggleOnlyUnread}
                className={`px-2.5 py-1.5 md:px-2.5 md:py-1 rounded-lg text-xs md:text-[11.5px] font-medium transition-all active:scale-95 ${
                  onlyUnread
                    ? "tactile-btn-primary text-white"
                    : "tactile-btn text-text-secondary hover:text-text-primary"
                }`}
              >
                仅未读
              </button>
            )}
            <button
              type="button"
              onClick={onMarkAllRead}
              title={markReadLabel}
              aria-label={markReadLabel}
              disabled={markReadDisabled}
              className="p-2 md:p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary disabled:opacity-50"
            >
              <CheckCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="偏好设置"
              className="p-2 md:p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary md:hidden"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search box */}
        <div className="relative">
          <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索文章..."
            className="w-full pl-9 md:pl-8 pr-8 py-2 md:py-1.5 text-base sm:text-[13px] rounded-xl md:rounded-lg tactile-inset text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="p-1 rounded text-text-muted hover:text-text-primary absolute right-2 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Article list */}
      <div
        ref={listScrollRef}
        onScroll={handleListScroll}
        className="flex-1 overflow-y-auto touch-scroll px-3 py-2.5 space-y-2.5 pb-6 bg-bg-secondary/45"
      >
        {loading ? (
          <div className="p-2 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl tactile-surface space-y-2 animate-pulse"
              >
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-bg-tertiary" />
                  <div className="h-3 w-24 rounded bg-bg-tertiary" />
                </div>
                <div className="h-4 w-5/6 rounded bg-bg-tertiary" />
                <div className="h-3 w-full rounded bg-bg-tertiary" />
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center px-6 animate-fade-in">
            <div className="w-12 h-12 rounded-2xl tactile-surface text-text-muted flex items-center justify-center mb-3">
              <Inbox className="w-5 h-5" />
            </div>
            <p className="font-serif text-base font-medium text-text-secondary">
              这里暂时没有文章
            </p>
            <p className="text-xs text-text-muted mt-1">
              {searchQuery
                ? "尝试更换搜索关键词"
                : "所有内容已读完，或点击订阅刷新"}
            </p>
          </div>
        ) : (
          <>
            {entries.map((entry, idx) => {
              const isSelected = entry.id === selectedEntryId;
              const isUnread = entry.status === "unread";
              const excerpt = showExcerpt ? extractPlainText(entry.content, 105) : "";
              const thumb = showThumbnail ? extractFirstImage(entry.content) : null;
              const staggerDelay = `${Math.min(idx, 10) * 28}ms`;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectEntry(entry)}
                  style={{ animationDelay: staggerDelay }}
                  className={`group w-full text-left px-3.5 py-3.5 rounded-xl relative block animate-list-item ${
                    isSelected
                      ? "tactile-surface ring-1 ring-accent/40 border-accent/50"
                      : "tactile-card"
                  }`}
                >
                  <span
                    className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-accent transition-all duration-200 ${
                      isSelected ? "opacity-100 scale-y-100" : "opacity-0 scale-y-50"
                    }`}
                  />

                  {/* Meta row */}
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-accent ring-2 ring-accent/20 shrink-0" />
                      )}
                      <FeedIcon
                        feedId={entry.feed_id}
                        hasIcon={Boolean(entry.feed?.icon?.icon_id)}
                        size={14}
                      />
                      <span className="text-[11.5px] text-text-muted truncate">
                        {entry.feed?.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {entry.starred && (
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      )}
                      <span className="text-[11px] text-text-muted tabular-nums">
                        {formatRelativeTime(entry.published_at)}
                      </span>
                    </div>
                  </div>

                  {/* Title + Excerpt + Optional Thumbnail */}
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <h3
                        className={`font-serif text-[15.5px] leading-[1.35] line-clamp-2 mb-1 ${
                          isUnread
                            ? "font-semibold text-text-primary"
                            : "font-medium text-text-secondary"
                        }`}
                      >
                        {entry.title || "无标题"}
                      </h3>
                      {excerpt && (
                        <p className="text-[12.5px] leading-relaxed text-text-muted line-clamp-2">
                          {excerpt}
                        </p>
                      )}
                    </div>

                    {thumb && (
                      <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-bg-tertiary border border-border-subtle mt-0.5 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumb}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          onError={(e) => {
                            const parent = e.currentTarget.parentElement;
                            if (parent) parent.style.display = "none";
                          }}
                        />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}

          </>
        )}
        {!loading && hasMore && (
              <div className="pt-1 pb-2 text-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loadingMore || updatingEntries}
                  className="w-full py-2.5 rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary tactile-btn flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {loadingMore
                    ? "加载中..."
                    : searching ? "加载更多搜索结果" : "加载更多"}
                </button>
              </div>
        )}
      </div>

      {/* Floating scroll-to-top button (PC & Mobile) */}
      <ScrollTopButton
        visible={showScrollTop}
        onClick={scrollListToTop}
        className="absolute right-4 bottom-24 md:bottom-5"
      />

      {/* Mobile bottom navigation bar */}
      <nav className="md:hidden shrink-0 border-t border-border-subtle bg-bg-primary/95 backdrop-blur-md px-2.5 py-1.5 safe-bottom grid grid-cols-4 gap-1 items-center z-20 shadow-[0_-4px_16px_rgba(0,0,0,0.04)]">
        <button
          type="button"
          onClick={() => onSelectView({ type: "unread", title: "未读文章" })}
          className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all active:scale-95 ${
            activeView.type === "unread"
              ? "tactile-pill-active text-accent font-semibold animate-tab-bounce"
              : "text-text-muted"
          }`}
        >
          <span className="relative">
            <Inbox className="w-5 h-5" />
            {totalUnread > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full tactile-btn-primary text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            )}
          </span>
          <span className="text-[10.5px] mt-0.5">未读</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectView({ type: "today", title: "今日更新" })}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-all active:scale-95 ${
            activeView.type === "today"
              ? "tactile-pill-active text-accent font-semibold animate-tab-bounce"
              : "text-text-muted"
          }`}
        >
          <Sun className="w-5 h-5" />
          <span className="text-[10.5px] mt-0.5">今日</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectView({ type: "starred", title: "我的收藏" })}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-all active:scale-95 ${
            activeView.type === "starred"
              ? "tactile-pill-active text-accent font-semibold animate-tab-bounce"
              : "text-text-muted"
          }`}
        >
          <Star className="w-5 h-5" />
          <span className="text-[10.5px] mt-0.5">收藏</span>
        </button>

        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-all active:scale-95 ${
            activeView.type === "feed" ||
            activeView.type === "category" ||
            activeView.type === "all"
              ? "tactile-pill-active text-accent font-semibold animate-tab-bounce"
              : "text-text-muted"
          }`}
        >
          <Rss className="w-5 h-5" />
          <span className="text-[10.5px] mt-0.5">订阅</span>
        </button>
      </nav>
    </section>
  );
}
