"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import {
  X,
  Palette,
  BookOpen,
  RefreshCw,
  User,
  Sun,
  Moon,
  Sparkles,
  RotateCcw,
  LogOut,
  Check,
  Server,
} from "lucide-react";
import {
  DEFAULT_READER_SETTINGS,
  type ContentWidth,
  type DefaultViewMode,
  type FontFamily,
  type MinifluxUser,
  type ReaderSettings,
  type ThemeMode,
} from "@/types/miniflux";

type SettingsTab = "appearance" | "reading" | "sync" | "account";

interface SettingsModalProps {
  open: boolean;
  settings: ReaderSettings;
  user?: MinifluxUser;
  serverUrl?: string;
  authSource?: "cookie" | "env";
  onClose: () => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onResetSettings: () => void;
  onLogout: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 py-2.5 text-left group"
    >
      <div className="min-w-0">
        <div className="text-[13.5px] font-medium text-text-primary">
          {label}
        </div>
        {description && (
          <div className="text-[11.5px] text-text-muted mt-0.5 leading-relaxed">
            {description}
          </div>
        )}
      </div>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? "bg-accent" : "tactile-inset"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsModal({
  open,
  settings,
  user,
  serverUrl,
  authSource,
  onClose,
  onUpdateSettings,
  onResetSettings,
  onLogout,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("appearance");

  if (!open) return null;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: "appearance", label: "外观排版", icon: <Palette className="w-4 h-4" /> },
    { id: "reading", label: "阅读列表", icon: <BookOpen className="w-4 h-4" /> },
    { id: "sync", label: "同步加载", icon: <RefreshCw className="w-4 h-4" /> },
    { id: "account", label: "账号连接", icon: <User className="w-4 h-4" /> },
  ];

  const previewFontClass =
    settings.fontFamily === "serif"
      ? "font-serif"
      : settings.fontFamily === "mono"
      ? "font-mono"
      : "font-sans";

  return (
    <Modal
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4 animate-fade-in"
      aria-labelledby="settings-title"
      onDismiss={onClose}
    >
      <div
        className="w-full sm:max-w-2xl h-[86dvh] sm:h-[600px] rounded-t-2xl sm:rounded-2xl tactile-surface flex flex-col overflow-hidden animate-slide-up-sheet sm:animate-pop-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="pt-2.5 pb-1 flex justify-center sm:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border-subtle flex items-center justify-between shrink-0">
          <div>
            <h2 id="settings-title" className="font-serif text-lg font-semibold text-text-primary">
              偏好设置
            </h2>
            <p className="text-[11.5px] text-text-muted">
              定制 my-fluxread 的视觉风格与阅读行为
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl tactile-btn text-text-secondary hover:text-text-primary"
            aria-label="关闭设置"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Responsive Tabs + Content */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Tab navigation */}
          <div className="px-3 py-2.5 sm:w-44 sm:py-3.5 border-b sm:border-b-0 sm:border-r border-border-subtle bg-bg-secondary/60 shrink-0">
            <div className="grid grid-cols-4 sm:grid-cols-1 gap-1">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-[13px] font-medium transition-all active:scale-95 ${
                      active
                        ? "tactile-pill-active text-accent border border-border-subtle"
                        : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary/60 border border-transparent"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto touch-scroll p-5 space-y-6">
            {tab === "appearance" && (
              <div className="space-y-6 animate-fade-in">
                {/* Theme Cards */}
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    主题配色
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        {
                          id: "pure",
                          label: "纯白",
                          sub: "极简净白",
                          bg: "bg-[#ffffff]",
                          text: "text-[#111111]",
                          border: "border-[#e6e6e9]",
                          icon: <Sparkles className="w-4 h-4 text-[#c96442]" />,
                        },
                        {
                          id: "light",
                          label: "浅色",
                          sub: "米白纸张",
                          bg: "bg-[#faf9f5]",
                          text: "text-[#1f1e1b]",
                          border: "border-[#e4dfd3]",
                          icon: <Sun className="w-4 h-4 text-[#c96442]" />,
                        },
                        {
                          id: "sepia",
                          label: "暖纸",
                          sub: "护眼羊皮",
                          bg: "bg-[#f6efe2]",
                          text: "text-[#2b2319]",
                          border: "border-[#dfd2bc]",
                          icon: <BookOpen className="w-4 h-4 text-[#b8562e]" />,
                        },
                        {
                          id: "dark",
                          label: "深色",
                          sub: "暖炭黑夜",
                          bg: "bg-[#1a1917]",
                          text: "text-[#eeeae2]",
                          border: "border-[#312e29]",
                          icon: <Moon className="w-4 h-4 text-[#df7d5c]" />,
                        },
                      ] as {
                        id: ThemeMode;
                        label: string;
                        sub: string;
                        bg: string;
                        text: string;
                        border: string;
                        icon: React.ReactNode;
                      }[]
                    ).map((t) => {
                      const active = settings.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onUpdateSettings({ theme: t.id })}
                          className={`relative rounded-xl border p-3 text-left transition-all active:scale-95 ${t.bg} ${t.border} ${
                            active
                              ? "ring-2 ring-accent ring-offset-2 ring-offset-bg-elevated shadow-md"
                              : "opacity-85 hover:opacity-100"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            {t.icon}
                            {active && (
                              <span className="w-4 h-4 rounded-full bg-accent text-white flex items-center justify-center">
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className={`text-xs font-semibold ${t.text}`}>
                            {t.label}
                          </div>
                          <div className={`text-[10.5px] opacity-65 mt-0.5 ${t.text}`}>
                            {t.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Typography Preview */}
                <div className="rounded-xl tactile-inset p-4">
                  <div className="text-[10.5px] text-text-muted mb-2">
                    实时排版预览
                  </div>
                  <p
                    className={`${previewFontClass} text-text-primary transition-all`}
                    style={{
                      fontSize: `${settings.fontSize}px`,
                      lineHeight: settings.lineHeight,
                    }}
                  >
                    阅读是一座随身携带的避难所。在安静的纸面质感与从容的字距之间，信息重新回归思考本身。
                  </p>
                </div>

                {/* Font Family */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-text-secondary">
                    阅读字体
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl tactile-inset">
                    {(
                      [
                        { id: "serif", label: "人文衬线" },
                        { id: "sans", label: "现代无衬线" },
                        { id: "mono", label: "等宽字体" },
                      ] as { id: FontFamily; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onUpdateSettings({ fontFamily: f.id })}
                        className={`py-2 px-1 rounded-lg text-xs font-medium transition-all active:scale-95 ${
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
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-secondary">字号大小</span>
                    <span className="tabular-nums font-medium text-accent">
                      {settings.fontSize}px
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          fontSize: Math.max(14, settings.fontSize - 1),
                        })
                      }
                      className="w-9 h-9 rounded-xl tactile-btn text-text-primary text-xs font-bold"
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
                      className="w-9 h-9 rounded-xl tactile-btn text-text-primary text-xs font-bold"
                    >
                      A+
                    </button>
                  </div>
                </div>

                {/* Line Height & Width */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-text-secondary">
                      正文行距
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl tactile-inset">
                      {[
                        { val: 1.55, label: "紧凑" },
                        { val: 1.85, label: "舒适" },
                        { val: 2.1, label: "宽松" },
                      ].map((lh) => (
                        <button
                          key={lh.val}
                          type="button"
                          onClick={() => onUpdateSettings({ lineHeight: lh.val })}
                          className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                            Math.abs(settings.lineHeight - lh.val) < 0.08
                              ? "tactile-pill-active text-text-primary"
                              : "text-text-muted hover:text-text-primary"
                          }`}
                        >
                          {lh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-text-secondary">
                      页面宽度
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl tactile-inset">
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
                          className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                            settings.contentWidth === w.id
                              ? "tactile-pill-active text-text-primary"
                              : "text-text-muted hover:text-text-primary"
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-border-subtle pt-2">
                  <ToggleSwitch
                    checked={settings.reducedMotion}
                    onChange={(v) => onUpdateSettings({ reducedMotion: v })}
                    label="减弱动态效果"
                    description="关闭列表入场与弹性微动效，获得更安静、省电的体验"
                  />
                </div>
              </div>
            )}

            {tab === "reading" && (
              <div className="space-y-5 animate-fade-in">
                <div className="divide-y divide-border-subtle">
                  <ToggleSwitch
                    checked={settings.autoMarkRead}
                    onChange={(v) => onUpdateSettings({ autoMarkRead: v })}
                    label="点开文章自动标为已读"
                    description="关闭后需要手动点击已读按钮或按 m 键标记"
                  />
                  <ToggleSwitch
                    checked={settings.showExcerpt}
                    onChange={(v) => onUpdateSettings({ showExcerpt: v })}
                    label="列表显示文章摘要"
                    description="关闭后文章列表更紧凑，一屏可浏览更多标题"
                  />
                  <ToggleSwitch
                    checked={settings.showThumbnail}
                    onChange={(v) => onUpdateSettings({ showThumbnail: v })}
                    label="列表显示文章缩略图"
                    description="自动提取正文首图作为卡片右侧预览图"
                  />
                  <ToggleSwitch
                    checked={settings.pullToNext}
                    onChange={(v) => onUpdateSettings({ pullToNext: v })}
                    label="手机端滑到底部上拉切下一篇"
                    description="阅读完当前文章后，在底部继续上拉直接进入下一篇"
                  />
                </div>

                {/* Default View */}
                <div className="space-y-2 pt-2 border-t border-border-subtle">
                  <label className="text-xs font-semibold text-text-secondary">
                    默认打开视图
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl tactile-inset">
                    {(
                      [
                        { id: "unread", label: "未读文章" },
                        { id: "today", label: "今日更新" },
                        { id: "all", label: "全部文章" },
                      ] as { id: DefaultViewMode; label: string }[]
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => onUpdateSettings({ defaultView: v.id })}
                        className={`py-2 rounded-lg text-xs font-medium transition-all ${
                          settings.defaultView === v.id
                            ? "tactile-pill-active text-text-primary"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sort Direction */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-text-secondary">
                    文章排序顺序
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl tactile-inset">
                    {(
                      [
                        { id: "desc", label: "最新发布优先" },
                        { id: "asc", label: "最早发布优先" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateSettings({ sortDirection: s.id })}
                        className={`py-2 rounded-lg text-xs font-medium transition-all ${
                          settings.sortDirection === s.id
                            ? "tactile-pill-active text-text-primary"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "sync" && (
              <div className="space-y-6 animate-fade-in">
                {/* Auto Refresh */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-text-secondary">
                    自动后台同步未读数与列表
                  </label>
                  <p className="text-[11.5px] text-text-muted">
                    定时静默拉取 Miniflux 最新计数，无需频繁手动点击刷新。
                  </p>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl tactile-inset">
                    {(
                      [
                        { val: 0, label: "关闭" },
                        { val: 5, label: "5 分钟" },
                        { val: 15, label: "15 分钟" },
                        { val: 30, label: "30 分钟" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ autoRefreshMinutes: opt.val })
                        }
                        className={`py-2 rounded-lg text-xs font-medium transition-all ${
                          settings.autoRefreshMinutes === opt.val
                            ? "tactile-pill-active text-text-primary"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Page Size */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-text-secondary">
                    单次加载文章数量
                  </label>
                  <p className="text-[11.5px] text-text-muted">
                    每次请求获取的文章条数，条数越少首屏加载越快。
                  </p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl tactile-inset">
                    {([30, 50, 100] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => onUpdateSettings({ pageSize: size })}
                        className={`py-2 rounded-lg text-xs font-medium transition-all ${
                          settings.pageSize === size
                            ? "tactile-pill-active text-text-primary"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        {size} 篇
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "account" && (
              <div className="space-y-5 animate-fade-in">
                <div className="rounded-2xl tactile-card p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl overflow-hidden tactile-surface p-0.5 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/logo.png"
                        alt="my-fluxread"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-text-primary truncate">
                        {user?.username || "Miniflux 用户"}
                      </div>
                      <div className="text-xs text-text-muted">
                        {authSource === "env"
                          ? "环境变量自动认证"
                          : "浏览器 Cookie 会话认证"}
                      </div>
                    </div>
                  </div>

                  {serverUrl && (
                    <div className="flex items-center gap-2 text-xs text-text-secondary rounded-xl tactile-inset px-3 py-2 break-all">
                      <Server className="w-3.5 h-3.5 text-text-muted shrink-0" />
                      <span>{serverUrl}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSettings();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl tactile-btn text-xs font-medium text-text-secondary hover:text-text-primary flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    恢复全部默认设置
                  </button>

                  {authSource === "cookie" && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogout();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/15 text-red-600 dark:text-red-400 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      退出登录 / 切换 Miniflux 服务器
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-text-muted text-center pt-2">
                  my-fluxread · 基于 Miniflux API 构建
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer quick reset on appearance tab */}
        <div className="px-5 py-3 border-t border-border-subtle bg-bg-secondary/50 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => onUpdateSettings(DEFAULT_READER_SETTINGS)}
            className="text-xs text-text-muted hover:text-accent flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl tactile-btn-primary text-white text-xs font-medium"
          >
            完成
          </button>
        </div>
      </div>
    </Modal>
  );
}
