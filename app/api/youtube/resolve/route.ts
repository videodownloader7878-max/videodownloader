// YouTube link check. Same contract and safeguards as /api/resolve, in its own function so the Facebook route stays
// small and untouched. Sources, in order:
//   1. Cobalt (free public service; fetches YouTube on its own servers, so Vercel's blocked IP doesn't matter).
//      Buttons point at /api/media, which redirects to a fresh Cobalt link; no bytes pass through Vercel.
//   2. yt-dlp on this server (the original path). Buttons point at /api/youtube/file.
//   3. YouTube's official embedded player, so the visitor can at least watch it, with the reason shown.
import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { adapters, validateUrl } from "@/lib/adapters";
import { limited } from "@/lib/rateLimit";
import { sameOrigin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getToolStatus, unavailableResponse } from "@/lib/toolStatus";
import { getYouTubeInfo, youtubeVideoId, toolsInstalled, NOT_INSTALLED, YT_QUALITIES } from "@/lib/social/youtube";
import { resolveYouTubeService } from "@/lib/social/services";
import { resolveEmbed } from "@/lib/embed/providers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
const SLUG = "youtube-downloader";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (await limited(ip)) return NextResponse.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });
  let body: { url?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const adapter = adapters[SLUG];
  const state = await getToolStatus(SLUG);
  if (!state.enabled) return unavailableResponse(state);
  const url = typeof body.url === "string" && body.url.length < 2048 ? validateUrl(SLUG, body.url) : null;
  if (!url) return NextResponse.json({ error: "Enter a full https:// link from YouTube." }, { status: 400 });
  const base = { platform: adapter.platform, alternatives: adapter.alternatives };
  const id = youtubeVideoId(url);
  if (!id) return NextResponse.json({ ...base, preview: null, limitation: "This doesn’t look like a link to a single YouTube video or Short.", download: null }, { headers: { "Cache-Control": "no-store" } });
  try {
    const visitor = createHash("sha256").update(`${ip}|${req.headers.get("user-agent") ?? ""}|${new Date().toISOString().slice(0, 10)}|${process.env.HASH_SALT ?? ""}`).digest("hex").slice(0, 32);
    await createAdminClient().from("usage_events").insert({ event_type: "tool_use", tool_slug: SLUG, path: `/${SLUG}`, visitor_hash: visitor });
  } catch { /* usage tracking is best-effort */ }
  const headers = { "Cache-Control": "no-store" };

  // oEmbed gives the title and says early if the video is removed or private; it runs alongside Cobalt.
  const [svc, meta] = await Promise.all([resolveYouTubeService(id, req.url), resolveEmbed("youtube", new URL(`https://www.youtube.com/watch?v=${id}`))]);
  const embed = meta.ok ? meta.embed : null;
  if (svc.ok) {
    const title = embed?.title ?? svc.download.title, thumbnail = embed?.thumbnail ?? svc.download.thumbnail;
    return NextResponse.json({ ...base, preview: { title, author: embed?.author ?? null, thumbnail }, limitation: adapter.limitation,
      download: { ...svc.download, title, thumbnail } }, { headers });
  }
  console.warn(`[youtube] cobalt failed for ${id} gone=${svc.gone}; trying yt-dlp`);
  // Nothing to fall back to when the video itself is gone.
  if (!meta.ok && svc.gone) return NextResponse.json({ ...base, preview: null, limitation: meta.reason, download: null }, { headers });
  const fallback = (reason: string) => embed
    ? NextResponse.json({ ...base, preview: null, limitation: reason, download: null, embed, notice: `Downloading isn’t possible for this video right now. ${reason} You can still watch it below.` }, { headers })
    : NextResponse.json({ ...base, preview: null, limitation: reason, download: null }, { headers });
  if (!toolsInstalled()) return fallback(NOT_INSTALLED);

  const r = await getYouTubeInfo(id);
  if (!r.ok) return fallback(r.reason);
  const { info } = r;
  const sum = (a: number | null, b: number | null | undefined) => (a == null || b == null ? null : a + b);
  const options = YT_QUALITIES.flatMap((q) => {
    const f = info.best[q];
    if (!f) return [];
    // Absolute same-origin link: the browser download helper needs a full URL.
    return [{ label: `${f.video.height ?? q}p`, url: new URL(`/api/youtube/file?id=${id}&q=${q}`, req.url).href, size: f.audio ? sum(f.video.size, f.audio.size) : f.video.size, format: "MP4" }];
  });
  // Audio only: the AAC track as an M4A file.
  if (info.audio) options.push({ label: "Audio", url: new URL(`/api/youtube/file?id=${id}&q=audio`, req.url).href, size: info.audio.size, format: "M4A" });
  return NextResponse.json({ ...base, preview: { title: info.title, author: null, thumbnail: info.thumbnail }, limitation: adapter.limitation,
    download: { title: info.title, thumbnail: info.thumbnail, options, via: "server" } }, { headers });
}

