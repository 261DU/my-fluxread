"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Rss } from "lucide-react";
import { minifluxApi } from "@/lib/api";

function createIconCache() {
  const icons = new Map<number, string | null>();
  const pending = new Map<number, Promise<string | null>>();

  return {
    get: (feedId: number) => icons.get(feedId),
    load(feedId: number) {
      if (icons.has(feedId)) return Promise.resolve(icons.get(feedId) ?? null);
      const request = pending.get(feedId);
      if (request) return request;
      const loading = minifluxApi.getFeedIcon(feedId).then((res) => {
        const src = res?.data ? "data:" + res.data : null;
        if (icons.size >= 512) {
          const oldest = icons.keys().next();
          if (!oldest.done) icons.delete(oldest.value);
        }
        icons.set(feedId, src);
        return src;
      }).finally(() => pending.delete(feedId));
      pending.set(feedId, loading);
      return loading;
    },
  };
}

const IconCacheContext = createContext<ReturnType<typeof createIconCache> | null>(null);

export function FeedIconScope({ children }: { children: ReactNode }) {
  const [cache] = useState(createIconCache);
  return <IconCacheContext.Provider value={cache}>{children}</IconCacheContext.Provider>;
}

interface FeedIconProps {
  feedId: number;
  hasIcon?: boolean;
  size?: number;
  className?: string;
}

export function FeedIcon({ feedId, hasIcon = true, size = 16, className = "" }: FeedIconProps) {
  const cache = useContext(IconCacheContext);
  const targetRef = useRef<HTMLSpanElement>(null);
  const [icon, setIcon] = useState<{ feedId: number; src: string | null } | null>(null);
  const src = hasIcon ? (icon?.feedId === feedId ? icon.src : cache?.get(feedId)) : null;

  useEffect(() => {
    const target = targetRef.current;
    if (!hasIcon || !cache || cache.get(feedId) !== undefined || !target) return;
    let active = true;
    const load = () => {
      cache.load(feedId).then((src) => {
        if (active) setIcon({ feedId, src });
      }).catch(() => {
        // A transient request failure can be retried when this icon is mounted again.
      });
    };
    if (!("IntersectionObserver" in window)) {
      load();
      return () => { active = false; };
    }

    const observer = new IntersectionObserver((items) => {
      if (items.some((item) => item.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "120px" });
    observer.observe(target);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [cache, feedId, hasIcon]);

  return (
    <span
      ref={targetRef}
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-[4px] overflow-hidden bg-bg-tertiary text-text-muted shrink-0 ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
          onError={() => setIcon({ feedId, src: null })}
        />
      ) : (
        <Rss className="w-2.5 h-2.5" />
      )}
    </span>
  );
}
