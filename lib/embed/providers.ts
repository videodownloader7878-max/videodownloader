// Official embedded players for YouTube, TikTok, Instagram and X. Free, no developer account, no token.
// Playback happens inside the platform's own player (an iframe on the platform's own host), so no video bytes pass
// through our server and nothing is downloaded. This is a viewer, not a downloader: we never return a file link.
//
// Safety rules:
// - The iframe address is built here from a validated ID on a fixed official host. HTML returned by oEmbed is never used.
// - Only plain text (title, author) and an https thumbnail on a known host are passed on; React escapes the text.
// - oEmbed is only used to tell "removed / private / not embeddable" apart from "fine". If the check is unavailable
//   (timeout, rate limit, outage) the player is still shown and displays the platform's own message.
// X post IDs (/<user>/status/<id>, /i/status/<id>) are parsed in lib/social/twitter.ts, shared with the downloader.
import { twitterId } from "../social/twitter";
export { twitterId };
export type EmbedProvider = "youtube" | "tiktok" | "instagram" | "twitter";
export type Embed = { provider: EmbedProvider; src: string; title: string | null; author: string | null; thumbnail: string | null; watchUrl: string };
export type EmbedResult = { ok: true; embed: Embed } | { ok: false; reason: string };
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

// Tools whose links also get the official player, as a fallback when downloading fails (lib/social/services.ts). YouTube uses
// the player the same way from /api/youtube/resolve.
export const EMBED_SLUGS: Record<string, EmbedProvider> = { "tiktok-downloader": "tiktok", "instagram-downloader": "instagram", "twitter-downloader": "twitter" };
// The only hosts an embed may point to. The client checks this list again before rendering.
export const EMBED_HOSTS = ["www.youtube-nocookie.com", "www.tiktok.com", "www.instagram.com", "platform.twitter.com"];

const NAME: Record<EmbedProvider, string> = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", twitter: "X" };
export const notAVideo = (p: EmbedProvider) => `This doesn’t look like a link to a single ${NAME[p]} video. Open the video, use Share → Copy link, and paste that link.`;
export const GONE = "This video doesn’t exist, was removed, or is private, so it can’t be shown.";
export const NOT_EMBEDDABLE = "This video is private, or its owner doesn’t allow it to be played on other websites. You can still watch it on YouTube.";

const TIMEOUT_MS = 5000;
const OK_TTL = 60 * 60 * 1000, FAIL_TTL = 5 * 60 * 1000, MAX_CACHE = 500;
// Small per-instance cache so repeated checks of the same video don't spend the platforms' free oEmbed quota.
const cache = new Map<string, { until: number; value: EmbedResult }>();
function remember(key: string, value: EmbedResult) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(key, { until: Date.now() + (value.ok ? OK_TTL : FAIL_TTL), value });
  return value;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export function youtubeId(u: URL): string | null {
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  if (host === "youtu.be") id = parts[0] ?? null;
  else if (parts[0] === "watch") id = u.searchParams.get("v");
  else if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) id = parts[1] ?? null;
  return id && YT_ID.test(id) ? id : null;
}

const TT_ID = /^\d{8,25}$/;
export function tiktokId(u: URL): string | null {
  const m = u.pathname.match(/\/(?:video|photo)\/(\d{8,25})(?:\/|$)/) ?? u.pathname.match(/^\/(?:embed\/v2|player\/v1)\/(\d{8,25})(?:\/|$)/);
  return m && TT_ID.test(m[1]) ? m[1] : null;
}
// Short share links (vm./vt.tiktok.com, tiktok.com/t/…) only redirect to the full video address.
const isTikTokShort = (u: URL) => /^(vm|vt)\.tiktok\.com$/i.test(u.hostname) || /^\/t\/[\w-]+/.test(u.pathname);

export function instagramCode(u: URL): { kind: "p" | "reel"; code: string } | null {
  const m = u.pathname.match(/(?:^|\/)(p|reels?|tv)\/([A-Za-z0-9_-]{5,64})(?:\/|$)/);
  return m ? { kind: m[1] === "p" || m[1] === "tv" ? "p" : "reel", code: m[2] } : null;
}

async function get(fetcher: Fetcher, url: string, init: RequestInit = {}) {
  return fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", headers: { accept: "application/json", ...(init.headers ?? {}) } });
}
const httpsOn = (v: unknown, host: RegExp) => {
  if (typeof v !== "string") return null;
  try { const u = new URL(v); return u.protocol === "https:" && host.test(u.hostname) ? u.href : null; } catch { return null; }
};
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

async function youtube(u: URL, fetcher: Fetcher): Promise<EmbedResult> {
  const id = youtubeId(u);
  if (!id) return { ok: false, reason: notAVideo("youtube") };
  const watchUrl = `https://www.youtube.com/watch?v=${id}`;
  const embed: Embed = { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: null, author: null, thumbnail: null, watchUrl };
  try {
    const r = await get(fetcher, `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`);
    if (r.status === 401 || r.status === 403) return { ok: false, reason: NOT_EMBEDDABLE };
    if (r.status === 404 || r.status === 400) return { ok: false, reason: GONE };
    if (r.ok) {
      const j = await r.json();
      embed.title = text(j.title, 200); embed.author = text(j.author_name, 100);
      embed.thumbnail = httpsOn(j.thumbnail_url, /^i\d?\.ytimg\.com$/i);
    }
  } catch { /* check unavailable: show the player, which explains any problem itself */ }
  return { ok: true, embed };
}

async function tiktok(u: URL, fetcher: Fetcher): Promise<EmbedResult> {
  let id = tiktokId(u);
  if (!id && isTikTokShort(u)) {
    // Read the redirect target only (no page content), staying on TikTok hosts, at most 3 hops.
    let cur = u;
    try {
      for (let i = 0; i < 3 && !id; i++) {
        const r = await fetcher(cur.href, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
        const loc = r.headers.get("location");
        if (r.status < 300 || r.status >= 400 || !loc) break;
        const next = new URL(loc, cur);
        if (next.protocol !== "https:" || !/(^|\.)tiktok\.com$/i.test(next.hostname)) break;
        cur = next; id = tiktokId(next);
      }
    } catch { /* fall through to the invalid-link message */ }
  }
  if (!id) return { ok: false, reason: notAVideo("tiktok") };
  // TikTok's oEmbed no longer returns a title or tells removed videos apart, so the player reports availability itself.
  return { ok: true, embed: { provider: "tiktok", src: `https://www.tiktok.com/player/v1/${id}?rel=0`, title: null, author: null, thumbnail: null, watchUrl: u.href } };
}

async function twitter(u: URL, _fetcher?: Fetcher): Promise<EmbedResult> {
  const id = twitterId(u);
  if (!id) return { ok: false, reason: notAVideo("twitter") };
  // The player reports a removed or private post itself, so there is no extra check (and no extra request) here.
  return { ok: true, embed: { provider: "twitter", src: `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${id}`, title: null, author: null, thumbnail: null, watchUrl: `https://x.com/i/status/${id}` } };
}

async function instagram(u: URL, fetcher: Fetcher): Promise<EmbedResult> {
  const ig = instagramCode(u);
  if (!ig) return { ok: false, reason: notAVideo("instagram") };
  const permalink = `https://www.instagram.com/${ig.kind}/${ig.code}/`;
  try {
    // Meta's oEmbed is free and tokenless for public posts (1,000 requests per hour). No version in the path, so it
    // keeps working when Meta retires API versions.
    const r = await get(fetcher, `https://graph.facebook.com/instagram_oembed?url=${encodeURIComponent(permalink)}`);
    if (r.status === 404) return { ok: false, reason: GONE };
    if (r.status === 400) {
      const j = await r.json().catch(() => ({}));
      if (j?.error?.code === 24 || j?.error?.code === 100) return { ok: false, reason: GONE };
    }
  } catch { /* check unavailable or rate limited: show the player, which explains any problem itself */ }
  return { ok: true, embed: { provider: "instagram", src: `https://www.instagram.com/${ig.kind}/${ig.code}/embed/`, title: null, author: null, thumbnail: null, watchUrl: permalink } };
}

export async function resolveEmbed(provider: EmbedProvider, input: URL, fetcher: Fetcher = fetch): Promise<EmbedResult> {
  const key = `${provider}|${input.href}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const run = provider === "youtube" ? youtube : provider === "tiktok" ? tiktok : provider === "twitter" ? twitter : instagram;
  return remember(key, await run(input, fetcher));
}

