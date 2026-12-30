import DOMPurify from "dompurify";

export function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffHour < 24) return `${diffHour} 小时前`;
  if (diffDay === 1) return "昨天";
  if (diffDay < 7) return `${diffDay} 天前`;

  const sameYear = date.getFullYear() === now.getFullYear();
  if (sameYear) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatFullDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function extractPlainText(html: string, maxLength = 140): string {
  if (!html) return "";
  const text = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + "…";
}

export function extractFirstImage(html: string): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
  if (!match?.[1]) return null;
  const src = match[1].trim();
  if (src.startsWith("http://") || src.startsWith("https://")) {
    return src;
  }
  return null;
}

export interface ExtractedVideo {
  src?: string;
  poster?: string;
  sources: { src: string; type?: string }[];
}

export interface ParsedArticleContent {
  segments: (
    | { type: "html"; html: string }
    | { type: "video"; video: ExtractedVideo }
  )[];
}

export function sanitizeArticleHtml(html: string): string {
  if (typeof window === "undefined") return html;

  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: [
      "target",
      "rel",
      "loading",
      "controls",
      "poster",
      "playsinline",
      "preload",
    ],
    FORBID_TAGS: ["style", "script", "iframe", "form", "input", "button"],
  });

  // Ensure external links open safely in a new tab and images lazy-load
  const doc = new DOMParser().parseFromString(clean, "text/html");
  doc.querySelectorAll("a[href]").forEach((a) => {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });
  doc.querySelectorAll("img").forEach((img) => {
    img.setAttribute("loading", "lazy");
    img.removeAttribute("width");
    img.removeAttribute("height");
  });
  doc.querySelectorAll("video").forEach((video) => {
    video.removeAttribute("width");
    video.removeAttribute("height");
    video.setAttribute("controls", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("preload", "metadata");
  });

  return doc.body.innerHTML;
}

export function parseArticleWithVideos(html: string): ParsedArticleContent {
  if (typeof window === "undefined" || !html) {
    return { segments: html ? [{ type: "html", html }] : [] };
  }

  const sanitized = sanitizeArticleHtml(html);
  if (!sanitized.includes("<video")) {
    return { segments: [{ type: "html", html: sanitized }] };
  }

  const doc = new DOMParser().parseFromString(sanitized, "text/html");
  const videos: ExtractedVideo[] = [];

  doc.querySelectorAll("video").forEach((videoEl) => {
    const src = videoEl.getAttribute("src") || undefined;
    const poster = videoEl.getAttribute("poster") || undefined;
    const sources: { src: string; type?: string }[] = [];

    videoEl.querySelectorAll("source").forEach((s) => {
      const sSrc = s.getAttribute("src");
      if (sSrc) {
        sources.push({
          src: sSrc,
          type: s.getAttribute("type") || undefined,
        });
      }
    });

    const idx = videos.length;
    videos.push({ src, poster, sources });

    const marker = doc.createTextNode(`__FLUX_VIDEO_${idx}__`);
    videoEl.parentNode?.replaceChild(marker, videoEl);
  });

  const parts = doc.body.innerHTML.split(/__FLUX_VIDEO_(\d+)__/g);
  const segments: ParsedArticleContent["segments"] = [];

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      if (parts[i].trim()) {
        segments.push({ type: "html", html: parts[i] });
      }
    } else {
      const videoIdx = Number(parts[i]);
      const video = videos[videoIdx];
      if (video && (video.src || video.sources.length > 0)) {
        segments.push({ type: "video", video });
      }
    }
  }

  return { segments };
}

export function getStartOfTodayUnix(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.floor(now.getTime() / 1000);
}
