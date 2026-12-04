// YouTube downloads with stock yt-dlp (ordinary extraction, Node as its JavaScript runtime).
// Not used: account cookies, PO tokens, the android_vr client, TLS/browser impersonation, third-party services.
// YouTube's media links are tied to the server's IP, so the file route streams them through our server; nothing is stored.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export type YtQuality = "1080" | "720" | "480" | "360";
export const YT_QUALITIES: YtQuality[] = ["1080", "720", "480", "360"];
export type YtFormat = { url: string; size: number | null; height: number | null };
// best: one entry per video quality (360 is a single file; the others are video + separate audio that our server merges).
// audio: the AAC (M4A) track on its own, offered as an audio-only download.
export type YtInfo = { id: string; title: string; thumbnail: string | null; duration: number | null; best: Record<YtQuality, { video: YtFormat; audio?: YtFormat } | null>; audio: YtFormat | null };
export type YtResult = { ok: true; info: YtInfo } | { ok: false; reason: string };

export const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const MAX_DURATION_S = 30 * 60; // longer videos would not finish within the function time limit
export const MEDIA_HOST = /(^|\.)googlevideo\.com$/i;

export const BOT_CHECK = "YouTube is asking this server to confirm it isn't a bot, so the video can't be fetched right now. Please try again later.";
export const UNAVAILABLE = "This YouTube video isn't available. It may be private, removed, age-restricted or blocked in this region.";
export const TOO_LONG = "This video is longer than 30 minutes, which is too long to prepare here.";
export const LIVE = "Live streams and premieres can't be downloaded.";
export const NO_FORMAT = "YouTube didn't offer an MP4 version of this video.";
export const TEMPORARY = "YouTube didn't answer in time. Please try again in a moment.";
export const NOT_INSTALLED = "YouTube downloads aren't available on this server right now.";

export function youtubeVideoId(u: URL): string | null {
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  if (host === "youtu.be") id = parts[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = u.searchParams.get("v");
    else if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) id = parts[1] ?? null;
  }
  return id && YT_ID.test(id) ? id : null;
}

// Binaries are fetched at build time into ./bin (scripts/fetch-youtube-tools.mjs) and traced into the YouTube routes.
export const toolPath = (name: "yt-dlp" | "ffmpeg") => join(process.cwd(), "bin", name);
export const toolsInstalled = () => existsSync(toolPath("yt-dlp"));
// Runs on a read-only filesystem on Vercel, so everything yt-dlp writes goes to /tmp. Only these variables are passed,
// so server secrets never reach the child processes.
export const childEnv = (): NodeJS.ProcessEnv => ({ PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: "/tmp", XDG_CACHE_HOME: "/tmp", TMPDIR: "/tmp", LANG: "C.UTF-8" } as unknown as NodeJS.ProcessEnv);

export function ytDlpArgs(id: string): string[] {
  return ["--no-config", "--no-playlist", "--no-cookies", "--no-warnings", "--cache-dir", "/tmp/yt-dlp-cache",
    "--js-runtimes", `node:${process.execPath}`,
    "--extractor-args", "youtube:player_client=default,-android_vr",
    "--socket-timeout", "15", "-J", `https://www.youtube.com/watch?v=${id}`];
}

type RawFormat = { url?: string; ext?: string; vcodec?: string; acodec?: string; width?: number; height?: number; filesize?: number; filesize_approx?: number; protocol?: string; format_note?: string };
type RawInfo = { id?: string; title?: string; thumbnail?: string; duration?: number; is_live?: boolean; live_status?: string; formats?: RawFormat[] };

// Quality is the short side (YouTube labels a 1080x1920 Short as 1080p), so vertical videos are handled correctly.
const side = (f: RawFormat) => (f.width && f.height ? Math.min(f.width, f.height) : f.height ?? 0);
const fmt = (f: RawFormat): YtFormat => ({ url: f.url!, size: f.filesize ?? f.filesize_approx ?? null, height: side(f) || null });
const usable = (f: RawFormat) => {
  if (!f.url || f.protocol !== "https") return false;
  try { return MEDIA_HOST.test(new URL(f.url).hostname); } catch { return false; }
};

const isAvc = (f: RawFormat) => String(f.vcodec ?? "").startsWith("avc1");
const bestAudio = (fs: RawFormat[]) => fs.filter((f) => f.vcodec === "none" && f.ext === "m4a" && String(f.acodec ?? "").startsWith("mp4a")).sort((a, b) => (b.filesize ?? 0) - (a.filesize ?? 0))[0];

// Picks H.264 + AAC MP4 formats that play everywhere: a single file (360p or lower) and, for 480p / 720p / 1080p, the best
// H.264 video at or below that height with separate audio that our server merges into one MP4. Each button is a different
// resolution: a tier that would repeat the one below it (a video with no 1080p, say) is left out. AV1 / VP9 are never used.
export function pickFormats(raw: RawInfo): YtInfo["best"] {
  const fs = (raw.formats ?? []).filter(usable);
  const single = fs.filter((f) => isAvc(f) && String(f.acodec ?? "").startsWith("mp4a") && f.ext === "mp4").sort((a, b) => side(b) - side(a))[0];
  const audio = bestAudio(fs);
  const videos = fs.filter((f) => isAvc(f) && f.acodec === "none" && f.ext === "mp4").sort((a, b) => side(b) - side(a));
  const out: YtInfo["best"] = { "1080": null, "720": null, "480": null, "360": single ? { video: fmt(single) } : null };
  let last = single ? side(single) : 0;
  for (const q of ["480", "720", "1080"] as const) {
    const v = videos.find((f) => side(f) <= Number(q));
    if (v && audio && side(v) > last) { out[q] = { video: fmt(v), audio: fmt(audio) }; last = side(v); }
  }
  return out;
}

// The audio-only download: the AAC track as an M4A file, relayed as-is (no re-encoding).
export function pickAudio(raw: RawInfo): YtFormat | null {
  const a = bestAudio((raw.formats ?? []).filter(usable));
  return a ? fmt(a) : null;
}

export function mapError(stderr: string): string {
  if (/confirm you.?re not a bot|Sign in to confirm/i.test(stderr)) return BOT_CHECK;
  if (/live event|is live|premiere/i.test(stderr)) return LIVE;
  if (/unavailable|private video|removed|age|inappropriate|not available in your country|members-only|copyright/i.test(stderr)) return UNAVAILABLE;
  if (/timed out|timeout|Temporary failure|HTTP Error 5\d\d/i.test(stderr)) return TEMPORARY;
  return UNAVAILABLE;
}

const cache = new Map<string, { until: number; value: YtResult }>();

// Runs yt-dlp -J with a time limit and a cap on output size.
export function runYtDlp(id: string, timeoutMs = 45000): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const p = spawn(toolPath("yt-dlp"), ytDlpArgs(id), { env: childEnv(), stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "", killed = false;
    const t = setTimeout(() => { killed = true; p.kill("SIGKILL"); }, timeoutMs);
    p.stdout.on("data", (d) => { if (out.length < 20_000_000) out += d; });
    p.stderr.on("data", (d) => { if (err.length < 20_000) err += d; });
    p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, stdout: "", stderr: String(e) }); });
    p.on("close", (code) => { clearTimeout(t); resolve({ code, stdout: out, stderr: killed ? "timed out" : err }); });
  });
}

export async function getYouTubeInfo(id: string, run = runYtDlp): Promise<YtResult> {
  if (!YT_ID.test(id)) return { ok: false, reason: UNAVAILABLE };
  const hit = cache.get(id);
  if (hit && hit.until > Date.now()) return hit.value;
  const r = await run(id);
  let value: YtResult;
  let raw: RawInfo | null = null;
  try { raw = r.code === 0 ? (JSON.parse(r.stdout) as RawInfo) : null; } catch { raw = null; }
  if (!raw) value = { ok: false, reason: mapError(r.stderr) };
  else if (raw.is_live || raw.live_status === "is_live" || raw.live_status === "is_upcoming") value = { ok: false, reason: LIVE };
  else if ((raw.duration ?? 0) > MAX_DURATION_S) value = { ok: false, reason: TOO_LONG };
  else {
    const best = pickFormats(raw), audio = pickAudio(raw);
    value = YT_QUALITIES.some((q) => best[q]) || audio
      ? { ok: true, info: { id, title: (raw.title ?? "YouTube video").slice(0, 200), thumbnail: typeof raw.thumbnail === "string" && raw.thumbnail.startsWith("https://") ? raw.thumbnail : null, duration: raw.duration ?? null, best, audio } }
      : { ok: false, reason: NO_FORMAT };
  }
  // Media links expire after a few hours; keep results briefly and only on this server instance (links are tied to its IP).
  cache.set(id, { until: Date.now() + (value.ok ? 20 : 2) * 60_000, value });
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
  return value;
}

export const forget = (id: string) => cache.delete(id);
