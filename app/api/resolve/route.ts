import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { adapters, validateUrl } from "@/lib/adapters";
import { limited } from "@/lib/rateLimit";
import { sameOrigin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getToolStatus, unavailableResponse } from "@/lib/toolStatus";
import { fetchFacebookVideo } from "@/lib/social/facebook";
import { EMBED_SLUGS, resolveEmbed, instagramCode, twitterId } from "@/lib/embed/providers";
import { GENERIC_SLUGS, resolveGeneric, resolveInstagram, resolveTikTok, resolveTwitter } from "@/lib/social/services";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (await limited(ip)) return NextResponse.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });
  let body: { slug?: unknown; url?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const slug = typeof body.slug === "string" ? body.slug : "";
  const adapter = adapters[slug];
  const url = typeof body.url === "string" && body.url.length < 2048 ? validateUrl(slug, body.url) : null;
  if (!adapter) return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
  // Status check comes before any processing, logging or outbound request. Only this tool is affected.
  const state = await getToolStatus(slug);
  if (!state.enabled) return unavailableResponse(state);
  if (!url) return NextResponse.json({ error: `Enter a full https:// link from ${adapter.platform}.` }, { status: 400 });

  // Metadata lookup only runs once the admin marks the integration "verified".
  const status = state.integration;
  try {
    const visitor = createHash("sha256").update(`${ip}|${req.headers.get("user-agent") ?? ""}|${new Date().toISOString().slice(0, 10)}|${process.env.HASH_SALT ?? ""}`).digest("hex").slice(0, 32);
    await createAdminClient().from("usage_events").insert({ event_type: "tool_use", tool_slug: slug, path: `/${slug}`, visitor_hash: visitor });
  } catch { /* usage tracking is best-effort */ }

  // TikTok, Instagram, X: downloads through free public services (lib/social/services.ts: tikwm and Cobalt for TikTok, Cobalt and
  // Instagram's embed page for Instagram, X's public embed data and Cobalt for X). If none can fetch the video, the platform's official embedded player is shown so it
  // can still be watched. No admin setup; the admin "Enabled" switch above still turns each tool off.
  const embedProvider = EMBED_SLUGS[slug];
  if (embedProvider) {
    const svc = slug === "tiktok-downloader" ? await resolveTikTok(url.href, req.url)
      : slug === "twitter-downloader" ? await resolveTwitter(url.href, twitterId(url), req.url)
      : await resolveInstagram(url.href, instagramCode(url), req.url);
    if (svc.ok) {
      const d = svc.download;
      const preview = d.thumbnail || svc.author ? { title: d.title, author: svc.author, thumbnail: d.thumbnail } : null;
      return NextResponse.json({ platform: adapter.platform, preview, limitation: adapter.limitation, alternatives: adapter.alternatives, download: d },
        { headers: { "Cache-Control": "no-store" } });
    }
    console.warn(`[resolve] ${slug} download sources failed gone=${svc.gone}; showing the official player`);
    const e = await resolveEmbed(embedProvider, url);
    const preview = e.ok && e.embed.title ? { title: e.embed.title, author: e.embed.author, thumbnail: e.embed.thumbnail } : null;
    const notice = e.ok ? (svc.gone ? `This ${adapter.platform} video can’t be downloaded: it may be private or removed.` : `Downloading isn’t possible for this video right now. Please try again in a few minutes.`) + " You can still watch it below." : undefined;
    return NextResponse.json({ platform: adapter.platform, preview, limitation: e.ok ? adapter.limitation : e.reason, alternatives: adapter.alternatives, embed: e.ok ? e.embed : null, notice },
      { headers: { "Cache-Control": "no-store" } });
  }

  // Pinterest, Vimeo, Dailymotion, Reddit, Threads, LinkedIn: downloads through Cobalt and, for Threads and LinkedIn, the public post page.
  if ((GENERIC_SLUGS as readonly string[]).includes(slug)) {
    const svc = await resolveGeneric(slug, url, req.url);
    if (svc.ok) {
      const d = svc.download;
      const preview = d.thumbnail ? { title: d.title, author: svc.author, thumbnail: d.thumbnail } : null;
      return NextResponse.json({ platform: adapter.platform, preview, limitation: adapter.limitation, alternatives: adapter.alternatives, download: d },
        { headers: { "Cache-Control": "no-store" } });
    }
    console.warn(`[resolve] ${slug} download sources failed gone=${svc.gone}`);
    const why = svc.gone ? `This ${adapter.platform} video can’t be downloaded: it may be private, removed, or need a login. Only public videos work.` : `We couldn’t fetch this ${adapter.platform} video right now. Please try again in a few minutes.`;
    return NextResponse.json({ platform: adapter.platform, preview: null, limitation: why, alternatives: adapter.alternatives }, { headers: { "Cache-Control": "no-store" } });
  }

  let preview: { title: string; author: string | null; thumbnail: string | null } | null = null;
  if (status === "verified" && adapter.oembed) {
    try {
      // Only the fixed, documented endpoint is called; the user's URL is passed as a query value, never fetched directly.
      const r = await fetch(`${adapter.oembed}?format=json&url=${encodeURIComponent(url.href)}`, { signal: AbortSignal.timeout(5000), headers: { accept: "application/json" }, cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        const thumb = typeof j.thumbnail_url === "string" && j.thumbnail_url.startsWith("https://") ? j.thumbnail_url : null;
        if (typeof j.title === "string") preview = { title: j.title.slice(0, 200), author: typeof j.author_name === "string" ? j.author_name.slice(0, 100) : null, thumbnail: thumb };
      }
    } catch { /* preview is optional */ }
  }
  // Facebook: public videos are downloadable. The file links come from the public page; the browser downloads the file.
  if (slug === "facebook-downloader") {
    const fb = await fetchFacebookVideo(url);
    const download = fb.ok ? { title: fb.video.title, thumbnail: fb.video.thumbnail, options: fb.video.options } : null;
    if (download && !preview) preview = { title: download.title, author: null, thumbnail: download.thumbnail };
    return NextResponse.json({ platform: adapter.platform, preview, limitation: fb.ok ? adapter.limitation : fb.reason, alternatives: adapter.alternatives, download },
      { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ platform: adapter.platform, preview, limitation: adapter.limitation, alternatives: adapter.alternatives });
}

