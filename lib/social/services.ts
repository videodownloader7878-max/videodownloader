// TikTok, Instagram and YouTube downloads through free public services, the same sources Social_Media_Downloader uses:
//   TikTok:    tikwm and Cobalt, raced (first answer wins)
//   Instagram: Cobalt, then Instagram's public embed page
//   X:         X's public embed data (syndication), then Cobalt
//   YouTube:   Cobalt (the existing yt-dlp path stays as the fallback, in /api/youtube/resolve)
// No accounts, cookies or keys are used, so only public posts work. When every source fails the caller falls back to the
// platform's official embedded player.
import { cobalt, type CobaltQuality, type CobaltResult } from "./cobalt";
import { tikwm, videoCodec, type TikwmResult } from "./tikwm";
import { instagramEmbedVideo, type IgVideo } from "./instagram";
import { twitterVideo } from "./twitter";
import { fetchMetaVideo, type MetaKind } from "./pagemeta";

export type Option = { label: string; url: string; size: number | null; format: string };
export type ServiceDownload = { title: string; thumbnail: string | null; options: Option[]; via: "service" };
export type ServiceResult = { ok: true; download: ServiceDownload; author: string | null } | { ok: false; gone: boolean };
export const GENERIC_SLUGS = ["pinterest-downloader", "vimeo-downloader", "dailymotion-downloader", "reddit-downloader", "threads-downloader", "linkedin-downloader"] as const;
export const MEDIA_SLUGS = ["tiktok-downloader", "instagram-downloader", "twitter-downloader", "youtube-downloader", ...GENERIC_SLUGS] as const;
export const MEDIA_QUALITIES: CobaltQuality[] = ["max", "1080", "720", "480", "360", "audio"];

export type Deps = { cobalt: typeof cobalt; tikwm: typeof tikwm; instagram: typeof instagramEmbedVideo; codec?: typeof videoCodec; twitter?: typeof twitterVideo; meta?: typeof fetchMetaVideo };
const real: Deps = { cobalt, tikwm, instagram: instagramEmbedVideo, codec: videoCodec, twitter: twitterVideo, meta: fetchMetaVideo };

// Tunnel links expire in about 90 seconds, so the button asks /api/media for a fresh one at click time.
// A "redirect" answer is the platform's own file link, which lasts hours, so it is used directly.
export function mediaLink(base: string, slug: string, url: string, q: CobaltQuality) {
  const u = new URL("/api/media", base);
  u.searchParams.set("s", slug); u.searchParams.set("u", url); u.searchParams.set("q", q);
  return u.href;
}
const optionUrl = (c: Extract<CobaltResult, { ok: true }>, base: string, slug: string, url: string, q: CobaltQuality) =>
  c.kind === "redirect" ? c.url : mediaLink(base, slug, url, q);

// Resolves with the first successful answer, or null when all fail. Failures that say "this post is gone" are reported.
async function first<T extends { ok: boolean; gone?: boolean }>(tasks: Promise<T>[]): Promise<{ win: T | null; gone: boolean }> {
  let gone = false;
  return new Promise((resolve) => {
    let left = tasks.length;
    for (const t of tasks) t.then((v) => {
      if (v.ok) resolve({ win: v, gone: false });
      else { if (v.gone) gone = true; if (--left === 0) resolve({ win: null, gone }); }
    }, () => { if (--left === 0) resolve({ win: null, gone }); });
  });
}

export const TIKWM_GRACE_MS = 4000;
export async function resolveTikTok(url: string, base: string, deps: Deps = real): Promise<ServiceResult> {
  type Tagged = { ok: boolean; gone?: boolean; t?: TikwmResult; c?: CobaltResult };
  const tw = deps.tikwm(url).then((t) => ({ ok: t.ok, gone: !t.ok && t.gone, t }) as Tagged, () => ({ ok: false }) as Tagged);
  const { win, gone } = await first<Tagged>([tw, deps.cobalt(url, "max").then((c) => ({ ok: c.ok, gone: !c.ok && c.gone, c }))]);
  // tikwm's answer is richer (title, cover, HD and SD, sizes), so when Cobalt answers first tikwm gets a short grace period.
  const late = win?.c?.ok ? await Promise.race([tw, new Promise<null>((r) => setTimeout(() => r(null), TIKWM_GRACE_MS))]) : null;
  const t = win?.t?.ok ? win.t : late?.t?.ok ? late.t : null;
  if (t?.ok) {
    const v = t.video;
    const options: Option[] = [];
    const hd = v.hd ? { url: v.hd, size: v.hdSize, format: "MP4" } : null, sd = v.sd ? { url: v.sd, size: v.sdSize, format: "MP4" } : null;
    // An HEVC "HD" file doesn't play everywhere, so the H.264 file comes first and the HD button says what it is.
    const codec = hd && sd && deps.codec ? await deps.codec(hd.url) : "unknown";
    if (hd && sd && codec === "hevc") options.push({ label: "SD (plays everywhere)", ...sd }, { label: "HD (HEVC, newer devices)", ...hd });
    else {
      if (hd) options.push({ label: "HD", ...hd });
      if (sd) options.push({ label: hd ? "SD" : "Video", ...sd });
    }
    return { ok: true, author: v.author, download: { title: v.title, thumbnail: v.thumbnail, options, via: "service" } };
  }
  if (win?.c?.ok) {
    return { ok: true, author: null, download: { title: "TikTok video", thumbnail: null, via: "service",
      options: [{ label: "HD", url: optionUrl(win.c, base, "tiktok-downloader", url, "max"), size: null, format: "MP4" }] } };
  }
  return { ok: false, gone };
}

export async function resolveInstagram(url: string, ig: { kind: "p" | "reel"; code: string } | null, base: string, deps: Deps = real): Promise<ServiceResult> {
  const c = await deps.cobalt(url, "max");
  if (c.ok) return { ok: true, author: null, download: { title: "Instagram video", thumbnail: null, via: "service",
    options: [{ label: "Original quality", url: optionUrl(c, base, "instagram-downloader", url, "max"), size: null, format: "MP4" }] } };
  const v: IgVideo | null = ig ? await deps.instagram(ig.kind, ig.code) : null;
  if (v) return { ok: true, author: v.author, download: { title: v.title, thumbnail: v.thumbnail, via: "service",
    options: [{ label: "Original quality", url: v.url, size: null, format: "MP4" }] } };
  return { ok: false, gone: !c.ok && c.gone };
}

// X: the public embed data first (several qualities, X's own CDN links, no Cobalt needed); Cobalt when that has nothing.
// A link that isn't a single post (no post ID) returns early so the caller can explain it.
export async function resolveTwitter(url: string, id: string | null, base: string, deps: Deps = real): Promise<ServiceResult> {
  if (!id) return { ok: false, gone: false };
  const t = deps.twitter ? await deps.twitter(id).catch(() => ({ ok: false, gone: false }) as const) : null;
  if (t?.ok) return { ok: true, author: t.video.author, download: { title: t.video.title, thumbnail: t.video.thumbnail, options: t.video.options, via: "service" } };
  const c = await deps.cobalt(url, "max");
  if (c.ok) return { ok: true, author: null, download: { title: "X video", thumbnail: null, via: "service",
    options: [{ label: "Original quality", url: optionUrl(c, base, "twitter-downloader", url, "max"), size: null, format: "MP4" }] } };
  return { ok: false, gone: (!!t && !t.ok && t.gone) || (!c.ok && c.gone) };
}

export async function resolveYouTubeService(id: string, base: string, deps: Deps = real): Promise<ServiceResult> {
  const watch = `https://www.youtube.com/watch?v=${id}`;
  const c = await deps.cobalt(watch, "720");
  if (!c.ok) return { ok: false, gone: c.gone };
  return { ok: true, author: null, download: { title: "YouTube video", thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, via: "service", options: [
    ...(["1080", "720", "480", "360"] as const).map((q) => ({ label: `${q}p`, url: mediaLink(base, "youtube-downloader", watch, q), size: null, format: "MP4" })),
    { label: "Audio", url: mediaLink(base, "youtube-downloader", watch, "audio"), size: null, format: "MP3" },
  ] } };
}


// Pinterest, Vimeo, Dailymotion, Reddit: Cobalt supports them directly. The first call proves the post can be fetched; the quality
// buttons then point at /api/media, which asks Cobalt for a fresh link at click time.
// Threads, LinkedIn: Cobalt doesn't cover them, so the public post page is read first (lib/social/pagemeta.ts) and Cobalt is the fallback.
const TITLE: Record<string, string> = { "pinterest-downloader": "Pinterest video", "vimeo-downloader": "Vimeo video", "dailymotion-downloader": "Dailymotion video",
  "reddit-downloader": "Reddit video", "threads-downloader": "Threads video", "linkedin-downloader": "LinkedIn video" };
const WITH_AUDIO = new Set(["vimeo-downloader", "dailymotion-downloader", "reddit-downloader"]);
const WITH_QUALITIES = new Set(["vimeo-downloader", "dailymotion-downloader", "reddit-downloader"]);
const META_KIND: Record<string, MetaKind> = { "threads-downloader": "threads", "linkedin-downloader": "linkedin" };
const extOf = (name: string | null) => name?.match(/\.([a-z0-9]{2,4})$/i)?.[1].toLowerCase() ?? null;

export async function resolveGeneric(slug: string, url: URL, base: string, deps: Deps = real): Promise<ServiceResult> {
  const title = TITLE[slug] ?? "Video";
  let gone = false;
  const kind = META_KIND[slug];
  if (kind && deps.meta) {
    const m = await deps.meta(kind, url).catch(() => ({ ok: false, gone: false }) as const);
    if (m.ok) return { ok: true, author: null, download: { title: m.video.title, thumbnail: m.video.thumbnail, options: m.video.options, via: "service" } };
    gone = m.gone;
  }
  const c = await deps.cobalt(url.href, "max");
  if (!c.ok) return { ok: false, gone: gone || c.gone };
  const ext = extOf(c.filename);
  const isImage = !!ext && /^(jpe?g|png|gif|webp)$/.test(ext);
  const best: Option = { label: isImage ? "Original image" : WITH_QUALITIES.has(slug) ? "Best quality" : "Original quality", url: optionUrl(c, base, slug, url.href, "max"),
    size: null, format: isImage ? ext!.toUpperCase().replace("JPEG", "JPG") : "MP4" };
  const options: Option[] = [best];
  if (!isImage && WITH_QUALITIES.has(slug)) for (const q of ["720", "480"] as const) options.push({ label: `${q}p`, url: mediaLink(base, slug, url.href, q), size: null, format: "MP4" });
  if (!isImage && WITH_AUDIO.has(slug)) options.push({ label: "Audio", url: mediaLink(base, slug, url.href, "audio"), size: null, format: "MP3" });
  return { ok: true, author: null, download: { title, thumbnail: null, options, via: "service" } };
}
