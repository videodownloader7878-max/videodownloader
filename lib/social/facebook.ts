// Facebook public video download. Reads the public video page (the same HTML a logged-out visitor gets) and
// returns the direct MP4 files Facebook already serves to that visitor. No login, cookies or private content:
// if Facebook asks for a login, the video is treated as not downloadable.
// The page is fetched only from Facebook hosts (every redirect hop is re-checked) and the returned file links
// must be on Facebook's video CDN (fbcdn.net). The file itself is downloaded by the visitor's browser.

export type FbOption = { label: string; quality: "HD" | "SD"; url: string; size: number | null; format: "MP4" };
export type FbVideo = { title: string; thumbnail: string | null; options: FbOption[] };
export type FbResult = { ok: true; video: FbVideo } | { ok: false; reason: string };

export const FB_PAGE_HOST = /(^|\.)(facebook\.com|fb\.watch)$/i;
export const FB_CDN_HOST = /(^|\.)fbcdn\.net$/i;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_HTML = 6_000_000;

export const NOT_PUBLIC = "This Facebook video can't be downloaded. It may be private, shared only with friends or a group, removed, or it needs a login. Only public videos are supported.";

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
// Values inside the page's embedded JSON are JSON string literals (escaped slashes, \u0025 and so on).
const jsonString = (raw: string): string | null => { try { const v = JSON.parse(`"${raw}"`); return typeof v === "string" ? v : null; } catch { return null; } };
const cdnUrl = (s: string | null): string | null => {
  if (!s) return null;
  try { const u = new URL(s); return u.protocol === "https:" && FB_CDN_HOST.test(u.hostname) ? u.href : null; } catch { return null; }
};
// Facebook signs video links for a regional edge near the server that asked (for Vercel, a US data-centre edge
// such as video-iad6-1.xx.fbcdn.net) that other networks often can't reach. The same signed link is valid on the
// global host, which routes each visitor to their nearest edge, so video links are rewritten to it.
export const GLOBAL_VIDEO_HOST = "video.xx.fbcdn.net";
export const globalVideoUrl = (s: string): string => {
  const u = new URL(s);
  if (/^video[.-][a-z0-9.-]*\.fbcdn\.net$/i.test(u.hostname)) u.hostname = GLOBAL_VIDEO_HOST;
  return u.href;
};
const videoUrl = (s: string | null): string | null => { const v = cdnUrl(s); return v ? globalVideoUrl(v) : null; };
const firstJson = (html: string, key: string): string | null => {
  const m = html.match(new RegExp(`"${key}":"((?:\\\\.|[^"\\\\])*)"`));
  return m ? jsonString(m[1]) : null;
};

export function cleanTitle(raw: string | null | undefined): string {
  let parts = decodeEntities(raw ?? "").split(" | ").map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && /^facebook$/i.test(parts[parts.length - 1])) parts = parts.slice(0, -1);
  if (parts.length > 1 && /\b(views?|reactions?|plays?|comments?)\b/i.test(parts[0])) parts = parts.slice(1);
  const t = parts.join(" | ").replace(/\s+/g, " ").trim().slice(0, 150);
  return t && !/^facebook$/i.test(t) ? t : "Facebook video";
}

// Pure: extracts title, thumbnail and HD/SD MP4 links from a Facebook video page.
export function parseFacebookHtml(html: string): FbVideo | null {
  const hd = videoUrl(firstJson(html, "browser_native_hd_url")) ?? videoUrl(firstJson(html, "playable_url_quality_hd"));
  const sd = videoUrl(firstJson(html, "browser_native_sd_url")) ?? videoUrl(firstJson(html, "playable_url"));
  const options: FbOption[] = [];
  if (hd) options.push({ label: "HD", quality: "HD", url: hd, size: null, format: "MP4" });
  if (sd && sd !== hd) options.push({ label: "SD", quality: "SD", url: sd, size: null, format: "MP4" });
  if (!options.length) return null;
  const og = html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i)?.[1] ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  const thumbRaw = html.match(/"preferred_thumbnail":\{"image":\{"uri":"((?:\\.|[^"\\])*)"/)?.[1] ?? html.match(/"thumbnailImage":\{"uri":"((?:\\.|[^"\\])*)"/)?.[1];
  const ogImage = html.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i)?.[1];
  const thumbnail = cdnUrl(thumbRaw ? jsonString(thumbRaw) : null) ?? cdnUrl(ogImage ? decodeEntities(ogImage) : null);
  return { title: cleanTitle(og), thumbnail, options };
}

const isLoginWall = (u: URL) => /^\/(login|checkpoint|recover)(\.php)?(\/|$)/i.test(u.pathname);

type Fetcher = typeof fetch;
// HEAD first; if the CDN refuses HEAD, a 1-byte range request reveals the total size in Content-Range.
async function fileSize(url: string, fetcher: Fetcher): Promise<number | null> {
  try {
    const h = await fetcher(url, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(4000), headers: { "User-Agent": UA } });
    const n = Number(h.headers.get("content-length"));
    if (h.ok && Number.isFinite(n) && n > 0) return n;
  } catch { /* try a range request */ }
  try {
    const g = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(4000), headers: { "User-Agent": UA, Range: "bytes=0-0" } });
    const n = Number(g.headers.get("content-range")?.match(/\/(\d+)$/)?.[1]);
    try { await g.body?.cancel(); } catch { /* ignore */ }
    if (Number.isFinite(n) && n > 0) return n;
  } catch { /* size is optional */ }
  return null;
}
// Fetches the public page (Facebook hosts only, max 5 redirects), parses it and looks up each file's size.
export async function fetchFacebookVideo(input: URL, fetcher: Fetcher = fetch): Promise<FbResult> {
  let url = new URL(input.href);
  let res: Response | null = null;
  try {
    for (let hop = 0; hop <= 5; hop++) {
      if (url.protocol !== "https:" || !FB_PAGE_HOST.test(url.hostname) || url.username || url.password || url.port) return { ok: false, reason: "That link doesn't lead to a Facebook video." };
      if (isLoginWall(url)) return { ok: false, reason: NOT_PUBLIC };
      res = await fetcher(url.href, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000),
        // Same headers a browser sends when a link is opened directly. Facebook answers short share links
        // (/share/v/…, /share/r/…) with 400 unless Sec-Fetch-Site is present.
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document", "Sec-Fetch-Site": "none" } });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) { url = new URL(loc, url); continue; }
      break;
    }
  } catch { return { ok: false, reason: "Facebook didn't answer in time. Please try again." }; }
  if (!res || (res.status >= 300 && res.status < 400)) return { ok: false, reason: "That Facebook link redirects too many times." };
  if (res.status >= 400 && res.status < 500) return { ok: false, reason: NOT_PUBLIC };
  if (!res.ok) return { ok: false, reason: "Facebook didn't return this video right now. Please try again in a moment." };
  const html = (await res.text()).slice(0, MAX_HTML);
  const video = parseFacebookHtml(html);
  if (!video) return { ok: false, reason: NOT_PUBLIC };
  // Sizes let the browser decide between saving with a proper name (small files) and a plain link (large files).
  await Promise.all(video.options.map(async (o) => { o.size = await fileSize(o.url, fetcher); }));
  return { ok: true, video };
}
