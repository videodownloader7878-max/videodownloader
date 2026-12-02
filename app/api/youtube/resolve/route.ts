// YouTube link check. Same contract and safeguards as /api/resolve, in its own function so the Facebook route stays
// small and untouched. Download buttons point at /api/youtube/file, which only accepts a video ID and a quality.
import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { adapters, validateUrl } from "@/lib/adapters";
import { limited } from "@/lib/rateLimit";
import { sameOrigin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getToolStatus, unavailableResponse } from "@/lib/toolStatus";
import { getYouTubeInfo, youtubeVideoId, toolsInstalled, NOT_INSTALLED } from "@/lib/social/youtube";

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
  if (!toolsInstalled()) return NextResponse.json({ ...base, preview: null, limitation: NOT_INSTALLED, download: null }, { headers: { "Cache-Control": "no-store" } });

  const r = await getYouTubeInfo(id);
  if (!r.ok) return NextResponse.json({ ...base, preview: null, limitation: r.reason, download: null }, { headers: { "Cache-Control": "no-store" } });
  const { info } = r;
  const sum = (a: number | null, b: number | null | undefined) => (a == null || b == null ? null : a + b);
  const options = (["720", "360"] as const).flatMap((q) => {
    const f = info.best[q];
    if (!f) return [];
    // Absolute same-origin link: the browser download helper needs a full URL.
    return [{ label: `${f.video.height ?? q}p`, url: new URL(`/api/youtube/file?id=${id}&q=${q}`, req.url).href, size: f.audio ? sum(f.video.size, f.audio.size) : f.video.size, format: "MP4" }];
  });
  return NextResponse.json({ ...base, preview: { title: info.title, author: null, thumbnail: info.thumbnail }, limitation: adapter.limitation,
    download: { title: info.title, thumbnail: info.thumbnail, options, via: "server" } }, { headers: { "Cache-Control": "no-store" } });
}
