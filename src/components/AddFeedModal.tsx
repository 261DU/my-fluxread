"use client";

import React, { useState } from "react";
import { X, Plus, Loader2, AlertCircle } from "lucide-react";
import { minifluxApi } from "@/lib/api";
import type { MinifluxCategory } from "@/types/miniflux";
import { Modal } from "@/components/Modal";

interface AddFeedModalProps {
  open: boolean;
  categories: MinifluxCategory[];
  onClose: () => void;
  onAdded: () => Promise<void>;
}

export function AddFeedModal({
  open,
  categories,
  onClose,
  onAdded,
}: AddFeedModalProps) {
  const [feedUrl, setFeedUrl] = useState("");
  const [categoryId, setCategoryId] = useState<string>(
    categories[0]?.id ? String(categories[0].id) : ""
  );
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      let targetCatId = Number(categoryId);

      if (creatingCategory && newCategoryName.trim()) {
        const created = await minifluxApi.createCategory(
          newCategoryName.trim()
        );
        targetCatId = created.id;
      }

      if (!targetCatId && categories[0]) {
        targetCatId = categories[0].id;
      }

      if (!targetCatId) {
        throw new Error("请先选择或创建一个分类");
      }

      await minifluxApi.createFeed(feedUrl.trim(), targetCatId);
      setFeedUrl("");
      setNewCategoryName("");
      setCreatingCategory(false);
      onClose();
      await onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加订阅失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-fade-in"
      aria-labelledby="add-feed-title"
      onDismiss={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl tactile-surface p-6 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="add-feed-title" className="font-serif text-lg font-semibold text-text-primary">
            添加 RSS 订阅源
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭添加订阅"
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1.5">
              订阅源地址（RSS / Atom / 网站链接）
            </label>
            <input
              type="url"
              required
              autoFocus
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder="https://example.com/feed.xml"
              className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-text-secondary">
                所属分类
              </label>
              <button
                type="button"
                onClick={() => setCreatingCategory((v) => !v)}
                className="text-xs text-accent hover:underline flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" />
                {creatingCategory ? "选择已有分类" : "新建分类"}
              </button>
            </div>

            {creatingCategory ? (
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="输入新分类名称，例如：技术博客"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            ) : (
              <select
                value={categoryId || String(categories[0]?.id || "")}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-text-secondary hover:bg-bg-tertiary transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl tactile-btn-primary text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              订阅
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
