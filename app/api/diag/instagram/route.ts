// PREVIEW-ONLY diagnostic (branch preview/instagram-embed-test, never merged). Tests Instagram's public embed page
// from Vercel's own servers: logged out, no cookies, no private API, no third-party services.
// Method under test: Lee-Winn/Social_Media_Downloader src/lib/downloader.ts tryInstagramEmbed() + extractContextJson().
// Safety: disabled in production; takes only shortcodes (never URLs); fixed host www.instagram.com; media URLs must be
// https on Instagram's CDN; the server reads at most 1 KB of media to check it and never relays video to the client.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";
const CODE = /^[A-Za-z0-9_-]{5,40}$/;
const CDN_HOST = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i;
const DEFAULT_CODES = ["DgLBIFYxY4O", "Dgag9HNNvvJ", "DgYNo9lBlfi", "DgF28H6PcXh", "Df7khkFoAZq"];
const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo);

type Media = { video_url?: string; is_video?: boolean; dimensions?: { width?: number; height?: number }; video_duration?: number };
// Same decoding as the repo's extractContextJson(): the "contextJSON" string value, JSON-decoded twice.
function contextMedia(html: string): Media | null {
  const k = html.indexOf('"contextJSON":');
  if (k < 0) return null;
  const q = html.indexOf('"', k + 14);
  let i = q + 1, esc = false;
  for (; i < html.length; i++) { const c = html[i]; if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') break; }
  try {
    const obj = JSON.parse(JSON.parse(html.slice(q, i + 1)));
    return obj?.gql_data?.shortcode_media || obj?.gql_data?.xdt_shortcode_media || obj?.context?.media || null;
  } catch { return null; }
}

async function attempt(code: string, round: number) {
  const t = Date.now();
  const out: Record<string, unknown> = { code, round };
  try {
    const r = await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`, {
      redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9", "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "none" },
    });
    out.embedStatus = r.status;
    const loc = r.headers.get("location");
    if (loc) { out.redirect = loc.split("?")[0]; out.loginWall = /\/accounts\/login/.test(loc); }
    if (r.status === 200) {
      const html = await r.text();
      out.htmlBytes = html.length;
      const m = contextMedia(html);
      out.isVideo = m?.is_video ?? null;
      let mediaUrl: URL | null = null;
      try { mediaUrl = m?.video_url ? new URL(m.video_url) : null; } catch { mediaUrl = null; }
      if (mediaUrl && mediaUrl.protocol === "https:" && CDN_HOST.test(mediaUrl.hostname)) {
        out.videoUrl = mediaUrl.href; out.cdnHost = mediaUrl.hostname;
        out.width = m?.dimensions?.width ?? null; out.height = m?.dimensions?.height ?? null;
        // 1 KB range probe from Vercel (no relay to the client).
        const p = await fetch(mediaUrl.href, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10000), headers: { "User-Agent": UA, Range: "bytes=0-1023" } });
        const buf = new Uint8Array(await p.arrayBuffer()).slice(0, 12);
        out.mediaStatus = p.status; out.contentType = p.headers.get("content-type");
        out.totalBytes = Number(p.headers.get("content-range")?.split("/")[1]) || null;
        out.acceptRanges = p.headers.get("accept-ranges"); out.cors = p.headers.get("access-control-allow-origin");
        out.mp4Signature = new TextDecoder("latin1").decode(buf.slice(4, 8)) === "ftyp";
      } else if (m?.video_url) out.rejectedUrlHost = (() => { try { return new URL(m.video_url!).hostname; } catch { return "invalid"; } })();
    }
  } catch (e) { out.error = e instanceof Error ? e.message : "error"; }
  out.ms = Date.now() - t;
  return out;
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return NextResponse.json({ error: "not found" }, { status: 404 });
  const u = new URL(req.url);
  const codes = (u.searchParams.get("codes")?.split(",") ?? DEFAULT_CODES).map((c) => c.trim()).filter((c) => CODE.test(c)).slice(0, 8);
  const rounds = clamp(Number(u.searchParams.get("rounds") ?? 1), 1, 3);
  const gapMs = clamp(Number(u.searchParams.get("gap") ?? 1500), 0, 5000);
  const started = Date.now();
  const attempts: Record<string, unknown>[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (const code of codes) {
      attempts.push(await attempt(code, round));
      await new Promise((s) => setTimeout(s, gapMs));
    }
  }
  const ok = attempts.filter((a) => a.mediaStatus === 206 && a.mp4Signature).length;
  const login = attempts.filter((a) => a.loginWall).length;
  return NextResponse.json({
    vercelEnv: process.env.VERCEL_ENV ?? "local", region: process.env.VERCEL_REGION ?? "local", at: new Date().toISOString(),
    durationMs: Date.now() - started, rssMB: Math.round(process.memoryUsage().rss / 1e6),
    summary: { attempts: attempts.length, videoOk: ok, loginWall: login, other: attempts.length - ok - login },
    attempts,
  }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
