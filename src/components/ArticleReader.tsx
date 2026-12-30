"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Type,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Keyboard,
  RotateCcw,
  ArrowUp,
} from "lucide-react";
import {
  DEFAULT_READER_SETTINGS,
  type ContentWidth,
  type FontFamily,
  type MinifluxEntry,
  type ReaderSettings,
  type ThemeMode,
} from "@/types/miniflux";
import { formatFullDate, parseArticleWithVideos } from "@/lib/format";
import { FeedIcon } from "@/components/FeedIcon";
import { ScrollTopButton } from "@/components/ScrollTopButton";
import { VideoPlayer } from "@/components/VideoPlayer";
import {
  ImageLightbox,
  type LightboxImage,
} from "@/components/ImageLightbox";

interface ArticleReaderProps {
  entry: MinifluxEntry | null;
  settings: ReaderSettings;
  fetchingFull: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  nextEntryTitle?: string;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onBackMobile: () => void;
  onToggleRead: (entry: MinifluxEntry) => void;
  onToggleStar: (entry: MinifluxEntry) => void;
  onFetchFullContent: (entry: MinifluxEntry) => void;
  onPrev: () => void;
  onNext: () => void;
}

const WIDTH_MAP: Record<ContentWidth, string> = {
  narrow: "600px",
  medium: "720px",
  wide: "880px",
};

const FONT_CLASS_MAP: Record<FontFamily, string> = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
};

export function ArticleReader({
  entry,
  settings,
  fetchingFull,
  hasPrev,
  hasNext,
  nextEntryTitle,
  onUpdateSettings,
  onBackMobile,
  onToggleRead,
  onToggleStar,
  onFetchFullContent,
  onPrev,
  onNext,
}: ArticleReaderProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Mobile pull-up-at-bottom to open next article
  const PULL_THRESHOLD = 62;
  const [pullOffset, setPullOffset] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const startedAtBottomRef = useRef(false);

  // Reset scroll, progress & pull state when switching articles
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setProgress(0);
    setShowScrollTop(false);
    setPullOffset(0);
    setLightboxIndex(null);
    pullStartYRef.current = null;
    startedAtBottomRef.current = false;
  }, [entry?.id]);

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (!settings.pullToNext || !hasNext || e.touches.length !== 1) return;
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
    startedAtBottomRef.current = atBottom;
    pullStartYRef.current = atBottom ? e.touches[0].clientY : null;
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (
      !settings.pullToNext ||
      !hasNext ||
      !startedAtBottomRef.current ||
      pullStartYRef.current === null
    ) {
      return;
    }
    const deltaY = pullStartYRef.current - e.touches[0].clientY;
    if (deltaY > 0) {
      // Smooth rubber-band resistance
      const nextOffset = Math.min(100, deltaY * 0.55);
      setPullOffset(nextOffset);
    } else if (pullOffset > 0) {
      setPullOffset(0);
    }
  }

  function handleTouchEnd() {
    if (pullOffset >= PULL_THRESHOLD && hasNext) {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(12);
        } catch {
          // Ignore unsupported vibrate
        }
      }
      setPullOffset(0);
      pullStartYRef.current = null;
      startedAtBottomRef.current = false;
      onNext();
      return;
    }
    setPullOffset(0);
    pullStartYRef.current = null;
    startedAtBottomRef.current = false;
  }

  const parsedContent = useMemo(() => {
    if (!entry?.content) return { segments: [] };
    return parseArticleWithVideos(entry.content);
  }, [entry?.content]);

  const videoEnclosures = useMemo(() => {
    if (!entry?.enclosures?.length) return [];
    const inlineUrls = new Set<string>();
    for (const seg of parsedContent.segments) {
      if (seg.type === "video") {
        if (seg.video.src) inlineUrls.add(seg.video.src);
        seg.video.sources.forEach((s) => inlineUrls.add(s.src));
      }
    }
    return entry.enclosures.filter(
      (enc) =>
        enc.mime_type?.startsWith("video/") &&
        enc.url &&
        !inlineUrls.has(enc.url)
    );
  }, [entry?.enclosures, parsedContent.segments]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setShowScrollTop(el.scrollTop > 280);
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) {
      setProgress(0);
      return;
    }
    setProgress(Math.min(100, Math.max(0, (el.scrollTop / max) * 100)));
  }

  function scrollToTop() {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleArticleClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;

    const imgEl = target as HTMLImageElement;
    const clickedSrc = imgEl.currentSrc || imgEl.getAttribute("src");
    if (!clickedSrc) return;

    e.preventDefault();
    e.stopPropagation();

    const container = e.currentTarget;
    const allImgs = Array.from(container.querySelectorAll("img"))
      .map((el) => ({
        src: el.currentSrc || el.getAttribute("src") || "",
        alt: el.getAttribute("alt") || undefined,
      }))
      .filter((item) => Boolean(item.src));

    const idx = allImgs.findIndex((item) => item.src === clickedSrc);
    setLightboxImages(allImgs.length > 0 ? allImgs : [{ src: clickedSrc, alt: imgEl.alt || undefined }]);
    setLightboxIndex(idx >= 0 ? idx : 0);
  }

  if (!entry) {
    return (
      <main className="hidden md:flex flex-1 flex-col items-center justify-center bg-bg-primary text-center p-8 select-none animate-fade-in">
        <div className="w-20 h-20 rounded-3xl overflow-hidden tactile-surface p-1.5 mb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="my-fluxread"
            className="w-full h-full object-cover rounded-2xl"
          />
        </div>
        <h3 className="font-serif text-xl font-semibold text-text-primary">
          选择一篇文章开始阅读
        </h3>
        <p className="text-sm text-text-muted mt-2 max-w-xs leading-relaxed">
          使用 <kbd className="px-1.5 py-0.5 text-xs rounded-md tactile-btn">j</kbd> /{" "}
          <kbd className="px-1.5 py-0.5 text-xs rounded-md tactile-btn">k</kbd>{" "}
          快速切换文章，点击右上角 <span className="font-medium text-text-secondary">Aa</span> 随时定制排版与主题。
        </p>
        <ImageLightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
      />
    </main>
    );
  }

  const isUnread = entry.status === "unread";

  return (
    <main className="flex-1 flex flex-col h-full bg-bg-primary min-w-0 relative animate-slide-in-right md:animate-none">
      {/* Top sticky toolbar */}
      <header className="min-h-14 px-3 sm:px-5 flex items-center justify-between border-b border-border-subtle bg-bg-primary/95 backdrop-blur-md shrink-0 relative z-20 safe-top">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-sm font-medium text-text-primary tactile-btn md:hidden"
            aria-label="返回列表"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回</span>
          </button>

          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              title="上一篇 (j)"
              className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              title="下一篇 (k)"
              className="p-1.5 rounded-lg tactile-btn text-text-secondary hover:text-text-primary disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right actions (on mobile, keep top bar minimal; secondary actions move to bottom bar) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleRead(entry)}
            title={isUnread ? "标为已读 (m)" : "标为未读 (m)"}
            className="hidden md:inline-flex p-2 rounded-lg tactile-btn text-text-secondary hover:text-text-primary"
          >
            {isUnread ? (
              <Circle key="unread" className="w-4 h-4 text-accent animate-check-pop" />
            ) : (
              <CheckCircle2 key="read" className="w-4 h-4 animate-check-pop" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleStar(entry)}
            title={entry.starred ? "取消收藏 (s)" : "收藏文章 (s)"}
            className="hidden md:inline-flex p-2 rounded-lg tactile-btn text-text-secondary hover:text-text-primary"
          >
            <Star
              key={entry.starred ? "starred" : "unstarred"}
              className={`w-4 h-4 transition-colors ${
                entry.starred
                  ? "text-amber-500 fill-amber-500 animate-star-pop"
                  : ""
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onFetchFullContent(entry)}
            disabled={fetchingFull}
            title="抓取原文全文"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium tactile-btn text-text-secondary hover:text-text-primary disabled:opacity-50"
          >
            {fetchingFull ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>抓取全文</span>
          </button>

          <a
            href={entry.url}
            target="_blank"
            rel="noopener noreferrer"
            title="在新标签页打开原文 (v)"
            className="p-2 rounded-lg tactile-btn text-text-secondary hover:text-text-primary"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          {/* Typography Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowAppearance((v) => !v);
                setShowShortcuts(false);
              }}
              title="阅读排版与主题设置"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                showAppearance
                  ? "tactile-btn-primary text-white"
                  : "tactile-btn text-text-secondary hover:text-text-primary"
              }`}
            >
              <Type className="w-4 h-4 md:w-3.5 md:h-3.5" />
              <span>Aa</span>
            </button>

            {showAppearance && (
              <>
                <div
                  className="fixed inset-0 z-30 bg-black/30 sm:bg-transparent animate-fade-in"
                  onClick={() => setShowAppearance(false)}
                />
                <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl tactile-surface p-5 pb-7 safe-bottom space-y-4 animate-slide-up-sheet sm:animate-pop-in sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-72 sm:rounded-2xl sm:p-4 sm:shadow-xl">
                  <div className="w-10 h-1 rounded-full bg-border-strong mx-auto -mt-1 mb-1 sm:hidden" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      阅读外观与排版
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings(DEFAULT_READER_SETTINGS)}
                      className="text-[11px] text-text-muted hover:text-accent flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      重置
                    </button>
                  </div>

                  {/* Theme */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-text-muted">主题配色</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: "pure", label: "纯白", swatch: "bg-white border-gray-200 text-gray-900" },
                          { id: "light", label: "浅色", swatch: "bg-[#faf9f5] border-[#e4dfd3] text-[#1f1e1b]" },
                          { id: "sepia", label: "暖纸", swatch: "bg-[#f6efe2] border-[#dfd2bc] text-[#2b2319]" },
                          { id: "dark", label: "深色", swatch: "bg-[#1a1917] border-[#312e29] text-[#eeeae2]" },
                        ] as { id: ThemeMode; label: string; swatch: string }[]
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onUpdateSettings({ theme: t.id })}
                          className={`py-1.5 rounded-lg text-[11px] font-medium border transition-all ${t.swatch} ${
                            settings.theme === t.id
                              ? "ring-2 ring-accent ring-offset-1 ring-offset-bg-elevated"
                              : "opacity-80 hover:opacity-100"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Family */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-text-muted">字体</label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl tactile-inset">
                      {(
                        [
                          { id: "serif", label: "人文衬线" },
                          { id: "sans", label: "无衬线" },
                          { id: "mono", label: "等宽" },
                        ] as { id: FontFamily; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateSettings({ fontFamily: f.id })}
                          className={`py-1 rounded-lg text-[11px] font-medium transition-all active:scale-95 ${
                            settings.fontFamily === f.id
                              ? "tactile-pill-active text-text-primary"
                              : "text-text-muted hover:text-text-primary"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Size */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-text-muted">
                      <span>字号</span>
                      <span className="tabular-nums font-medium text-text-secondary">
                        {settings.fontSize}px
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            fontSize: Math.max(14, settings.fontSize - 1),
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-bg-tertiary hover:bg-border-subtle text-text-primary text-xs font-bold"
                      >
                        A-
                      </button>
                      <input
                        type="range"
                        min={14}
                        max={24}
                        step={1}
                        value={settings.fontSize}
                        onChange={(e) =>
                          onUpdateSettings({ fontSize: Number(e.target.value) })
                        }
                        className="flex-1 accent-[var(--accent)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            fontSize: Math.min(24, settings.fontSize + 1),
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-bg-tertiary hover:bg-border-subtle text-text-primary text-xs font-bold"
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  {/* Line Height */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-text-muted">行距</label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-bg-tertiary">
                      {[
                        { val: 1.55, label: "紧凑" },
                        { val: 1.8, label: "舒适" },
                        { val: 2.05, label: "宽松" },
                      ].map((lh) => (
                        <button
                          key={lh.val}
                          type="button"
                          onClick={() => onUpdateSettings({ lineHeight: lh.val })}
                          className={`py-1 rounded-lg text-xs font-medium transition-colors ${
                            Math.abs(settings.lineHeight - lh.val) < 0.05
                              ? "bg-bg-elevated text-text-primary shadow-xs"
                              : "text-text-muted hover:text-text-primary"
                          }`}
                        >
                          {lh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Content Width */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-text-muted">页面宽度</label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-bg-tertiary">
                      {(
                        [
                          { id: "narrow", label: "窄版" },
                          { id: "medium", label: "标准" },
                          { id: "wide", label: "宽版" },
                        ] as { id: ContentWidth; label: string }[]
                      ).map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => onUpdateSettings({ contentWidth: w.id })}
                          className={`py-1 rounded-lg text-xs font-medium transition-colors ${
                            settings.contentWidth === w.id
                              ? "bg-bg-elevated text-text-primary shadow-xs"
                              : "text-text-muted hover:text-text-primary"
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Shortcuts help */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setShowShortcuts((v) => !v);
                setShowAppearance(false);
              }}
              title="键盘快捷键"
              className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              <Keyboard className="w-4 h-4" />
            </button>
            {showShortcuts && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowShortcuts(false)}
                />
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-border-subtle bg-bg-elevated shadow-xl p-3.5 z-40 text-xs space-y-2 animate-pop-in">
                  <div className="font-semibold text-text-primary mb-1">
                    快捷键
                  </div>
                  {[
                    ["j", "上一篇文章"],
                    ["k", "下一篇文章"],
                    ["m", "切换已读/未读"],
                    ["s", "收藏 / 取消收藏"],
                    ["v", "打开原文链接"],
                    ["/", "聚焦搜索框"],
                  ].map(([key, desc]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between text-text-secondary"
                    >
                      <span>{desc}</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-bg-tertiary border border-border-subtle font-mono text-[11px] text-text-primary">
                        {key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Reading progress hairline */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-transparent overflow-hidden">
          <div
            className="h-full bg-accent transition-[width] duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      {/* Scrollable article content */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="flex-1 overflow-y-auto overflow-x-hidden touch-scroll px-4 sm:px-8 md:px-10 py-6 sm:py-10 pb-14 md:pb-12"
      >
        <article
          key={entry.id}
          className={`mx-auto w-full min-w-0 animate-article-reveal ${FONT_CLASS_MAP[settings.fontFamily]}`}
          style={{
            maxWidth: WIDTH_MAP[settings.contentWidth],
            transform: pullOffset > 0 ? `translateY(-${pullOffset * 0.32}px)` : undefined,
            transition: pullOffset === 0 ? "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)" : "none",
          }}
        >
          {/* Article Header */}
          <div className="mb-8 pb-6 border-b border-border-subtle">
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted mb-3">
              <FeedIcon
                feedId={entry.feed_id}
                hasIcon={Boolean(entry.feed?.icon?.icon_id)}
                size={16}
              />
              <span className="font-medium text-text-secondary">
                {entry.feed?.title}
              </span>
              {entry.feed?.category?.title && (
                <>
                  <span>·</span>
                  <span className="px-2 py-0.5 rounded-full bg-bg-tertiary text-text-muted text-[11px]">
                    {entry.feed.category.title}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-text-primary leading-[1.3] mb-4">
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-accent transition-colors"
              >
                {entry.title || "无标题"}
              </a>
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              {entry.author && <span>作者：{entry.author}</span>}
              <span>{formatFullDate(entry.published_at)}</span>
              {entry.reading_time > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  预计阅读 {entry.reading_time} 分钟
                </span>
              )}
            </div>
          </div>

          {/* Enclosure Videos (if not already embedded in HTML) */}
          {videoEnclosures.length > 0 && (
            <div className="mb-6">
              {videoEnclosures.map((enc) => (
                <VideoPlayer
                  key={enc.id}
                  sources={[{ src: enc.url, type: enc.mime_type }]}
                />
              ))}
            </div>
          )}

          {/* Article Body */}
          <div
            onClick={handleArticleClick}
            className="article-prose animate-article-body"
            style={{
              fontSize: `${settings.fontSize}px`,
              lineHeight: settings.lineHeight,
            }}
          >
            {parsedContent.segments.map((seg, idx) =>
              seg.type === "video" ? (
                <VideoPlayer
                  key={`vid-${idx}`}
                  src={seg.video.src}
                  sources={seg.video.sources}
                  poster={seg.video.poster}
                />
              ) : (
                <div
                  key={`html-${idx}`}
                  dangerouslySetInnerHTML={{ __html: seg.html }}
                />
              )
            )}
          </div>

          {/* Mobile pull-up-for-next-article cue */}
          <div className="md:hidden mt-10 pt-6 border-t border-border-subtle">
            {hasNext ? (
              <button
                type="button"
                onClick={onNext}
                className={`w-full rounded-2xl px-4 py-4 text-center transition-all duration-150 active:scale-[0.98] ${
                  pullOffset >= PULL_THRESHOLD
                    ? "tactile-btn-primary text-white"
                    : "tactile-card text-text-secondary"
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-medium">
                  <ArrowUp
                    className={`w-4 h-4 transition-transform duration-150 ${
                      pullOffset >= PULL_THRESHOLD ? "scale-110 -translate-y-0.5" : ""
                    }`}
                  />
                  <span>
                    {!settings.pullToNext
                      ? "点击阅读下一篇"
                      : pullOffset >= PULL_THRESHOLD
                      ? "松手进入下一篇"
                      : "继续上拉阅读下一篇"}
                  </span>
                </div>
                {nextEntryTitle && (
                  <p
                    className={`font-serif text-[14.5px] font-medium mt-1.5 line-clamp-1 ${
                      pullOffset >= PULL_THRESHOLD
                        ? "text-white"
                        : "text-text-primary"
                    }`}
                  >
                    {nextEntryTitle}
                  </p>
                )}
                <div className="mt-2.5 h-1.5 w-24 mx-auto rounded-full bg-black/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-75 ${
                      pullOffset >= PULL_THRESHOLD ? "bg-white" : "bg-accent"
                    }`}
                    style={{
                      width: `${Math.min(100, (pullOffset / PULL_THRESHOLD) * 100)}%`,
                    }}
                  />
                </div>
              </button>
            ) : (
              <p className="text-center text-xs text-text-muted py-3">
                已经是最后一篇文章了
              </p>
            )}
          </div>

          {/* Bottom footer navigation (desktop) */}
          <div className="hidden md:flex mt-14 pt-6 border-t border-border-subtle items-center justify-between gap-4">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary tactile-btn disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
              上一篇
            </button>

            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-text-muted hover:text-accent transition-colors flex items-center gap-1"
            >
              访问原文
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary tactile-btn disabled:opacity-35"
            >
              下一篇
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </article>
      </div>

      {/* Floating scroll-to-top button (PC & Mobile) */}
      <ScrollTopButton
        visible={showScrollTop}
        onClick={scrollToTop}
        className="absolute right-4 bottom-24 md:right-7 md:bottom-7"
      />

      {/* Mobile thumb-friendly bottom action bar */}
      <nav className="md:hidden shrink-0 border-t border-border-subtle bg-bg-primary/95 backdrop-blur-md px-2 py-1.5 safe-bottom grid grid-cols-5 items-center z-20">
        <button
          type="button"
          onClick={onPrev}
          disabled={!hasPrev}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-text-secondary active:bg-bg-tertiary disabled:opacity-30"
          aria-label="上一篇"
        >
          <ChevronLeft className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">上一篇</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleRead(entry)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-text-secondary active:bg-bg-tertiary"
          aria-label={isUnread ? "标为已读" : "标为未读"}
        >
          {isUnread ? (
            <Circle className="w-5 h-5 text-accent" />
          ) : (
            <CheckCircle2 className="w-5 h-5" />
          )}
          <span className="text-[10px] mt-0.5">{isUnread ? "未读" : "已读"}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleStar(entry)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-text-secondary active:scale-90 active:bg-bg-tertiary transition-transform"
          aria-label={entry.starred ? "取消收藏" : "收藏"}
        >
          <Star
            key={entry.starred ? "m-starred" : "m-unstarred"}
            className={`w-5 h-5 ${
              entry.starred
                ? "text-amber-500 fill-amber-500 animate-star-pop"
                : ""
            }`}
          />
          <span className="text-[10px] mt-0.5">{entry.starred ? "已藏" : "收藏"}</span>
        </button>

        <button
          type="button"
          onClick={() => onFetchFullContent(entry)}
          disabled={fetchingFull}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-text-secondary active:bg-bg-tertiary disabled:opacity-50"
          aria-label="抓取全文"
        >
          {fetchingFull ? (
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
          ) : (
            <FileText className="w-5 h-5" />
          )}
          <span className="text-[10px] mt-0.5">全文</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!hasNext}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-text-secondary active:bg-bg-tertiary disabled:opacity-30"
          aria-label="下一篇"
        >
          <ChevronRight className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">下一篇</span>
        </button>
      </nav>
      <ImageLightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
      />
    </main>
  );
}
