"use client";

import React, { useEffect, useState } from "react";
import { Rss } from "lucide-react";
import { minifluxApi } from "@/lib/api";

const iconCache = new Map<number, string | null>();
const pendingRequests = new Map<number, Promise<string | null>>();

function loadFeedIcon(feedId: number): Promise<string | null> {
  if (iconCache.has(feedId)) {
    return Promise.resolve(iconCache.get(feedId) ?? null);
  }
  const existing = pendingRequests.get(feedId);
  if (existing) return existing;

  const req = minifluxApi
    .getFeedIcon(feedId)
    .then((res) => {
      const dataUri = res?.data ? `data:${res.data}` : null;
      iconCache.set(feedId, dataUri);
      return dataUri;
    })
    .catch(() => {
      iconCache.set(feedId, null);
      return null;
    })
    .finally(() => {
      pendingRequests.delete(feedId);
    });

  pendingRequests.set(feedId, req);
  return req;
}

interface FeedIconProps {
  feedId: number;
  hasIcon?: boolean;
  size?: number;
  className?: string;
}

export function FeedIcon({
  feedId,
  hasIcon = true,
  size = 16,
  className = "",
}: FeedIconProps) {
  const [src, setSrc] = useState<string | null>(() =>
    iconCache.has(feedId) ? (iconCache.get(feedId) ?? null) : null
  );

  useEffect(() => {
    if (!hasIcon) return;
    if (iconCache.has(feedId)) {
      setSrc(iconCache.get(feedId) ?? null);
      return;
    }
    let active = true;
    loadFeedIcon(feedId).then((uri) => {
      if (active) setSrc(uri);
    });
    return () => {
      active = false;
    };
  }, [feedId, hasIcon]);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-[4px] object-cover shrink-0 ${className}`}
        onError={() => setSrc(null)}
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-[4px] bg-bg-tertiary text-text-muted shrink-0 ${className}`}
    >
      <Rss className="w-2.5 h-2.5" />
    </span>
  );
}
