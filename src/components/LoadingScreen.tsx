"use client";

import React from "react";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({
  message = "正在连接 Miniflux，整理今日阅读…",
}: LoadingScreenProps) {
  return (
    <div className="h-[100dvh] w-full flex flex-col items-center justify-center bg-bg-primary text-text-primary px-6 relative overflow-hidden select-none">
      {/* Subtle warm ambient radial backdrop */}
      <div
        className="pointer-events-none absolute w-72 h-72 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, var(--accent) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center animate-pop-in">
        {/* Minimal serif brand title */}
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-text-primary">
          my-fluxread
        </h1>
        <p className="text-xs text-text-muted mt-2">{message}</p>

        {/* Tactile recessed progress bar */}
        <div className="mt-6 w-48 h-2 rounded-full tactile-inset overflow-hidden p-[1px]">
          <div className="h-full w-2/5 rounded-full tactile-btn-primary animate-loading-bar" />
        </div>
      </div>
    </div>
  );
}
