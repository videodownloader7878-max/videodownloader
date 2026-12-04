// Streams a YouTube video to the browser. Accepts only a validated 11-character video ID and a quality (never a URL),
// so it can't be used as a general proxy. Media must come from googlevideo.com. Nothing is written to disk.
//  - q=360: single MP4 file relayed as-is, with HTTP Range support (resumable downloads).
//  - q=audio: the AAC track as an M4A file, relayed as-is the same way (no re-encoding).
//  - q=480 / 720 / 1080: separate H.264 video + AAC audio merged by FFmpeg into a streamed MP4 (no Range: it is generated live).
import { spawn } from "node:child_process";
import { Readable, type Writable } from "node:stream";
import { NextResponse } from "next/server";
import { limited } from "@/lib/rateLimit";
import { getToolStatus, unavailableResponse } from "@/lib/toolStatus";
import { childEnv, forget, getYouTubeInfo, toolPath, toolsInstalled, MEDIA_HOST, NOT_INSTALLED, YT_ID, YT_QUALITIES, type YtFormat, type YtQuality } from "@/lib/social/youtube";
import { safeFilename } from "@/lib/download-utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;
const MAX_BYTES = 500 * 1024 * 1024;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const disposition = (name: string) => `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`;
// Downloads a googlevideo.com file in 10 MB Range chunks (as yt-dlp does for YouTube) and yields its bytes.
// A dropped connection is retried up to 3 times, resuming at the exact byte already received. Redirects are followed
// only while they stay on googlevideo.com.
async function* chunked(url: string, signal: AbortSignal): AsyncGenerator<Uint8Array> {
  const STEP = 10 * 1024 * 1024;
  let start = 0, total = Infinity, failures = 0;
  while (start < total) {
    try {
      const r = await fetch(url, { signal, headers: { Range: `bytes=${start}-${start + STEP - 1}` } });
      if (!MEDIA_HOST.test(new URL(r.url).hostname)) throw new Error("redirected off googlevideo.com");
      if ((r.status !== 206 && r.status !== 200) || !r.body) throw new Error(`upstream ${r.status}`);
      // 206: total comes from Content-Range. 200 (Range ignored) is only accepted from byte 0, using Content-Length,
      // so a retry can never append the file twice or stop early without an error.
      if (r.status === 200 && start > 0) throw new Error("server ignored Range on resume");
      total = r.status === 206 ? Number(r.headers.get("content-range")?.split("/")[1]) : Number(r.headers.get("content-length"));
      if (!Number.isFinite(total) || total <= 0) throw new Error("unknown file size");
      let got = 0;
      for await (const part of r.body as unknown as AsyncIterable<Uint8Array>) { got += part.length; start += part.length; yield part; }
      if (!got) throw new Error("empty chunk");
      failures = 0;
    } catch (e) {
      if (signal.aborted || ++failures > 3) throw e;
      const cause = (e as { cause?: { code?: string } })?.cause?.code ?? (e instanceof Error ? e.message : String(e));
      console.warn(`[youtube] retrying chunk at byte ${start} (${failures}/3): ${cause}`);
      await new Promise((res) => setTimeout(res, 500 * failures));
    }
  }
}
// Feeds a chunked download into one of FFmpeg's input pipes.
function feed(url: string, sink: Writable, signal: AbortSignal, onError: () => void) {
  const src = Readable.from(chunked(url, signal));
  src.on("error", (e) => { if (!signal.aborted) console.error("[youtube] stream download failed:", e instanceof Error ? `${e.message} ${(e as { cause?: { code?: string } }).cause?.code ?? ""}` : e); onError(); }); sink.on("error", () => src.destroy());
  src.pipe(sink);
}
// 1-byte check that YouTube will actually serve a link (it sometimes refuses fresh links with 403).
async function reachable(f: YtFormat): Promise<boolean> {
  try {
    const r = await fetch(f.url, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(10_000) });
    await r.arrayBuffer();
    return (r.status === 206 || r.status === 200) && MEDIA_HOST.test(new URL(r.url).hostname);
  } catch { return false; }
}
const onYouTubeCdn = (f: YtFormat) => { try { const u = new URL(f.url); return u.protocol === "https:" && MEDIA_HOST.test(u.hostname); } catch { return false; } };

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "", qParam = u.searchParams.get("q") ?? "";
  if (!YT_ID.test(id) || !(qParam === "audio" || (YT_QUALITIES as string[]).includes(qParam))) return fail("Invalid request.", 400);
  const q = qParam as YtQuality | "audio";
  const state = await getToolStatus("youtube-downloader");
  if (!state.enabled) return unavailableResponse(state);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  // Range requests resuming the same file don't count against the limit.
  if (!req.headers.get("range") && await limited(`ytfile:${ip}`, 6, 60_000)) return fail("Too many downloads. Wait a minute and try again.", 429);
  if (!toolsInstalled()) return fail(NOT_INSTALLED, 503);

  let r = await getYouTubeInfo(id);
  if (!r.ok) return fail(r.reason, 422);
  const name = q === "audio" ? `${safeFilename(r.info.title)}.m4a` : `${safeFilename(r.info.title)} ${r.info.best[q]?.video.height ?? q}p.mp4`;

  // Single files (360p video, or the audio track) are relayed as they are.
  if (q === "360" || q === "audio") {
    const range = req.headers.get("range");
    for (let attempt = 0; attempt < 2; attempt++) {
      const f = r.ok ? (q === "audio" ? r.info.audio : r.info.best["360"]?.video ?? null) : null;
      if (!f || !onYouTubeCdn(f)) return fail("This quality isn't available for this video.", 404);
      if (f.size && f.size > MAX_BYTES) return fail("This file is larger than 500 MB.", 413);
      const fetched = await fetch(f.url, { signal: req.signal, headers: range && /^bytes=\d*-\d*$/.test(range) ? { Range: range } : {} }).catch(() => null);
      // Redirects are followed only while they stay on googlevideo.com.
      const up = fetched && MEDIA_HOST.test(new URL(fetched.url).hostname) ? fetched : null;
      if (up && (up.status === 200 || up.status === 206) && up.body) {
        const h = new Headers({ "Content-Type": q === "audio" ? "audio/mp4" : "video/mp4", "Content-Disposition": disposition(name), "Accept-Ranges": "bytes", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        for (const k of ["content-length", "content-range"]) { const v = up.headers.get(k); if (v) h.set(k, v); }
        return new Response(up.body, { status: up.status, headers: h });
      }
      if (up?.status === 416) return new Response(null, { status: 416, headers: { "Content-Range": up.headers.get("content-range") ?? "" } });
      // Expired or refused link: drop the cached result and extract once more.
      forget(id); r = await getYouTubeInfo(id);
      if (!r.ok) return fail(r.reason, 422);
    }
    return fail("YouTube refused the download. Please try again.", 502);
  }

  let f = r.info.best[q];
  // Before merging, make sure YouTube serves both links; if it refuses them, extract fresh links once.
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!f?.audio || !onYouTubeCdn(f.video) || !onYouTubeCdn(f.audio)) return fail("This quality isn't available for this video.", 404);
    const [okV, okA] = await Promise.all([reachable(f.video), reachable(f.audio)]);
    if (okV && okA) break;
    if (attempt === 1) return fail("YouTube refused the download. Please try again.", 502);
    console.warn("[youtube] links refused before merge, extracting again", id);
    forget(id); r = await getYouTubeInfo(id);
    if (!r.ok) return fail(r.reason, 422);
    f = r.info.best[q];
  }
  if (!f?.audio) return fail("This quality isn't available for this video.", 404);
  if ((f.video.size ?? 0) + (f.audio.size ?? 0) > MAX_BYTES) return fail("This file is larger than 500 MB.", 413);
  // FFmpeg never touches the network (static builds can't resolve hostnames): our code downloads both streams and pipes
  // them in on file descriptors 3 (video) and 4 (audio). FFmpeg only copies them into one MP4, no re-encoding.
  const ff = spawn(toolPath("ffmpeg"), ["-hide_banner", "-loglevel", "error", "-nostdin", "-i", "pipe:3", "-i", "pipe:4",
    "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"],
    { env: childEnv(), stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"] });
  let err = "";
  ff.stderr!.on("data", (d) => { if (err.length < 4000) err += d; });
  const kill = () => { if (ff.exitCode === null) ff.kill("SIGKILL"); };
  const upstream = new AbortController();
  req.signal.addEventListener("abort", () => upstream.abort());
  ff.once("close", () => upstream.abort());
  feed(f.video.url, ff.stdio[3] as Writable, upstream.signal, kill);
  feed(f.audio.url, ff.stdio[4] as Writable, upstream.signal, kill);
  const timer = setTimeout(kill, 290_000);
  req.signal.addEventListener("abort", kill);
  // Wait for the first bytes so a failed merge returns a clear error instead of an empty "successful" download.
  const first = await new Promise<Buffer | null>((resolve) => {
    ff.stdout!.once("data", (d: Buffer) => resolve(d));
    ff.once("close", () => resolve(null));
    ff.once("error", () => resolve(null));
  });
  if (!first) { clearTimeout(timer); forget(id); console.error("[youtube] merge failed", id, err.trim().slice(0, 300)); return fail("The video couldn't be prepared. Please try again.", 502); }
  ff.stdout!.pause();
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new Uint8Array(first));
      ff.stdout!.on("data", (d: Buffer) => { c.enqueue(new Uint8Array(d)); if ((c.desiredSize ?? 1) <= 0) ff.stdout!.pause(); });
      ff.once("close", (code) => { clearTimeout(timer); if (code === 0) c.close(); else c.error(new Error("merge failed")); });
      ff.stdout!.resume();
    },
    pull() { ff.stdout!.resume(); },
    cancel() { clearTimeout(timer); kill(); },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "video/mp4", "Content-Disposition": disposition(name), "Accept-Ranges": "none", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

