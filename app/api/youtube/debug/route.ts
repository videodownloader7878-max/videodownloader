// TEMPORARY diagnostics: shows what each public Cobalt instance answers (HTTP status + start of the body) for one fixed
// test video, as seen from this server. Open /api/youtube/debug in a browser. It takes no input, returns no secrets and is
// rate limited. Delete this file once YouTube downloads are sorted out.
import { NextResponse } from "next/server";
import { limited } from "@/lib/rateLimit";
import { COBALT_INSTANCES } from "@/lib/social/cobalt";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (await limited(`ytdebug:${ip}`, 5, 60_000)) return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  const results = await Promise.all(COBALT_INSTANCES.map(async (instance) => {
    const t0 = Date.now();
    try {
      const r = await fetch(instance, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", videoQuality: "720", youtubeVideoCodec: "h264", filenameStyle: "basic", downloadMode: "auto" }),
      });
      const text = await r.text();
      return { instance, httpStatus: r.status, ms: Date.now() - t0, contentType: r.headers.get("content-type"), body: text.slice(0, 300) };
    } catch (e) {
      return { instance, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e), ms: Date.now() - t0 };
    }
  }));
  return NextResponse.json({ checkedAt: new Date().toISOString(), results }, { headers: { "Cache-Control": "no-store" } });
}
