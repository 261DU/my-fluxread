"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ExternalLink,
  AlertCircle,
  Loader2,
} from "lucide-react";

export interface VideoSourceItem {
  src: string;
  type?: string;
}

interface VideoPlayerProps {
  src?: string;
  sources?: VideoSourceItem[];
  poster?: string;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

export function VideoPlayer({ src, sources = [], poster }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [hasError, setHasError] = useState(false);

  const primarySrc = src || sources[0]?.src || "";
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  function scheduleHideControls() {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setShowControls(true);
    if (playing) {
      hideTimerRef.current = setTimeout(() => {
        setShowControls(false);
      }, 2600);
    }
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => setHasError(true));
    } else {
      v.pause();
    }
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }

  function cycleSpeed() {
    const v = videoRef.current;
    const nextIdx = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIdx);
    if (v) {
      v.playbackRate = SPEED_OPTIONS[nextIdx];
    }
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const v = videoRef.current;
    if (!v || !duration) return;
    const nextTime = (Number(e.target.value) / 100) * duration;
    v.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  async function toggleFullscreen() {
    const container = containerRef.current;
    const video = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    if (!container) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container.requestFullscreen) {
        await container.requestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch {
      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    }
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleHideControls}
      onMouseLeave={() => playing && setShowControls(false)}
      className="my-6 w-full rounded-2xl overflow-hidden bg-[#141312] border border-border-subtle shadow-[0_8px_28px_-6px_rgba(0,0,0,0.22)] relative group select-none"
    >
      <div className="relative w-full aspect-video bg-[#141312] flex items-center justify-center">
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          playsInline
          preload="metadata"
          onClick={() => {
            togglePlay();
            scheduleHideControls();
          }}
          onPlay={() => {
            setPlaying(true);
            setHasError(false);
            scheduleHideControls();
          }}
          onPause={() => {
            setPlaying(false);
            setShowControls(true);
          }}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onCanPlay={() => setBuffering(false)}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime || 0);
          }}
          onError={() => {
            setBuffering(false);
            setHasError(true);
          }}
          className="w-full h-full object-contain cursor-pointer"
        >
          {sources.map((s, idx) => (
            <source key={idx} src={s.src} type={s.type} />
          ))}
        </video>

        {/* Center Play Overlay (when paused and no error) */}
        {!playing && !hasError && !buffering && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="播放视频"
            className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/30"
          >
            <span className="w-16 h-16 rounded-full tactile-btn-primary text-white flex items-center justify-center shadow-[0_8px_28px_rgba(0,0,0,0.4)] transition-transform duration-200 hover:scale-105 active:scale-95">
              <Play className="w-7 h-7 fill-white ml-1" />
            </span>
          </button>
        )}

        {/* Buffering Spinner */}
        {buffering && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
            <Loader2 className="w-9 h-9 text-white animate-spin drop-shadow" />
          </div>
        )}

        {/* Error Fallback */}
        {hasError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#181715]/95 text-center px-6 gap-3">
            <AlertCircle className="w-8 h-8 text-[#df7d5c]" />
            <div className="text-sm font-medium text-[#eeeae2]">
              视频无法直接加载（可能受源站防盗链或格式限制）
            </div>
            {primarySrc && (
              <a
                href={primarySrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl tactile-btn-primary text-white text-xs font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                在新标签页打开视频
              </a>
            )}
          </div>
        )}

        {/* Custom Bottom Control Bar */}
        {!hasError && (
          <div
            className={`absolute inset-x-0 bottom-0 pt-10 pb-2.5 px-3 sm:px-4 bg-gradient-to-t from-black/80 via-black/45 to-transparent transition-opacity duration-200 ${
              showControls || !playing
                ? "opacity-100"
                : "opacity-0 pointer-events-none"
            }`}
          >
            {/* Scrubber bar */}
            <div className="relative flex items-center h-4 mb-1 group/seek">
              <div className="w-full h-1 group-hover/seek:h-1.5 bg-white/25 rounded-full overflow-hidden transition-all">
                <div
                  className="h-full bg-[#df7d5c] rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={progressPct}
                onChange={handleSeek}
                aria-label="播放进度"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* Controls row */}
            <div className="flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? "暂停" : "播放"}
                  className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all"
                >
                  {playing ? (
                    <Pause className="w-4 h-4 fill-white" />
                  ) : (
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "取消静音" : "静音"}
                  className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-white/70" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <span className="text-[11.5px] font-mono tabular-nums text-white/85">
                  {formatDuration(currentTime)} / {formatDuration(duration)}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={cycleSpeed}
                  title="切换倍速"
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-white/90 hover:bg-white/15 active:scale-95 transition-all tabular-nums"
                >
                  {SPEED_OPTIONS[speedIndex]}x
                </button>

                {primarySrc && (
                  <a
                    href={primarySrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="在新标签页打开视频"
                    className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? "退出全屏" : "全屏"}
                  className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all"
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
