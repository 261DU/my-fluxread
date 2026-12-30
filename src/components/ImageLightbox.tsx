"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

export interface LightboxImage {
  src: string;
  alt?: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  currentIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export function ImageLightbox({
  images,
  currentIndex,
  onClose,
  onChangeIndex,
}: ImageLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  const isOpen = currentIndex !== null && images[currentIndex] !== undefined;
  const current = isOpen ? images[currentIndex] : null;
  const hasPrev = isOpen && currentIndex > 0;
  const hasNext = isOpen && currentIndex < images.length - 1;

  useEffect(() => {
    setZoomed(false);
  }, [currentIndex]);

  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft" && hasPrev && currentIndex !== null) {
        e.preventDefault();
        onChangeIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight" && hasNext && currentIndex !== null) {
        e.preventDefault();
        onChangeIndex(currentIndex + 1);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, currentIndex, hasPrev, hasNext, onClose, onChangeIndex]);

  if (!isOpen || !current || currentIndex === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/88 backdrop-blur-md animate-fade-in select-none"
      onClick={onClose}
    >
      {/* Top toolbar */}
      <div
        className="flex items-center justify-between px-4 py-3 safe-top text-white/90 shrink-0 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs font-mono tabular-nums text-white/75 px-2.5 py-1 rounded-full bg-white/10">
          {images.length > 1
            ? `${currentIndex + 1} / ${images.length}`
            : "查看大图"}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            title={zoomed ? "还原大小" : "放大查看"}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all"
          >
            {zoomed ? (
              <ZoomOut className="w-4 h-4" />
            ) : (
              <ZoomIn className="w-4 h-4" />
            )}
          </button>

          <a
            href={current.src}
            target="_blank"
            rel="noopener noreferrer"
            title="在新标签页打开原图"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            title="关闭 (Esc)"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main image stage */}
      <div className="flex-1 relative flex items-center justify-center overflow-auto touch-scroll p-4 sm:p-8">
        {hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(currentIndex - 1);
            }}
            aria-label="上一张"
            className="fixed left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm active:scale-90 transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={current.src}
          src={current.src}
          alt={current.alt || ""}
          onClick={(e) => {
            e.stopPropagation();
            setZoomed((z) => !z);
          }}
          className={`rounded-xl shadow-2xl transition-transform duration-200 animate-pop-in ${
            zoomed
              ? "max-w-none w-auto max-h-none scale-100 cursor-zoom-out"
              : "max-w-full max-h-[78dvh] object-contain cursor-zoom-in"
          }`}
          style={zoomed ? { width: "min(160vw, 1400px)" } : undefined}
        />

        {hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(currentIndex + 1);
            }}
            aria-label="下一张"
            className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm active:scale-90 transition-all"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Optional alt caption */}
      {current.alt && (
        <div
          className="px-6 pb-5 pt-1 safe-bottom text-center text-xs text-white/75 max-w-2xl mx-auto line-clamp-2 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {current.alt}
        </div>
      )}
    </div>
  );
}
