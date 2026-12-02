import { NextResponse } from "next/server";
import { validateUrl } from "@/lib/adapters";
import { limited } from "@/lib/rateLimit";
import { getToolStatus } from "@/lib/toolStatus";
import { cobalt, type CobaltQuality } from "@/lib/social/cobalt";
import { MEDIA_QUALITIES, MEDIA_SLUGS } from "@/lib/social/services";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

// GET /api/media?s=<tool>&u=<post link>&q=max|720|360
// Asks Cobalt for a fresh file link and redirects the browser to it. Nothing is downloaded or relayed here: the file goes
// from Cobalt to the visitor. Only links accepted by that tool's own URL check are passed on.
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const p = new URL(req.url).searchParams;
  const slug = p.get("s") ?? "", q = (p.get("q") ?? "") as CobaltQuality, raw = p.get("u") ?? "";
  const err = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  if (!(MEDIA_SLUGS as readonly string[]).includes(slug) || !MEDIA_QUALITIES.includes(q) || raw.length > 2048) return err(400, "Invalid request.");
  const url = validateUrl(slug, raw);
  if (!url) return err(400, "Invalid request.");
  if (await limited(`media:${ip}`, 20)) return err(429, "Too many downloads at once. Wait a minute and try again.");
  if (!(await getToolStatus(slug)).enabled) return err(503, "This tool is turned off at the moment.");
  const c = await cobalt(url.href, q);
  if (!c.ok) {
    console.warn(`[media] ${slug} q=${q} failed gone=${c.gone}`);
    return err(502, c.gone ? "This video is private, removed or can’t be downloaded." : "The download service is busy. Try again in a minute.");
  }
  return new NextResponse(null, { status: 302, headers: { Location: c.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
