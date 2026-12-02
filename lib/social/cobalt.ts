// Cobalt (https://github.com/imputnet/cobalt) is an open-source media downloader. Its operators run free public instances
// with an open API: no key, no account, no cookies are sent by us. Cobalt fetches the post on its own servers and hands back
// a short-lived link to the file ("tunnel", streamed by Cobalt) or the platform's own file link ("redirect").
// Because Cobalt does the fetching, the platform never sees Vercel's IP, which is what blocks our own YouTube extraction.
//
// Tunnel links expire after about 90 seconds, so download buttons point at /api/media, which asks Cobalt for a fresh link at
// click time and redirects the browser to it. The video bytes go from Cobalt to the visitor, never through Vercel.
//
// Same list as Social_Media_Downloader uses; every entry was checked to answer without a challenge (no Turnstile).
export const COBALT_INSTANCES = ["https://co.otomir23.me/", "https://rue-cobalt.xenon.zone/", "https://cobaltapi.cjs.nz/"];
export type CobaltQuality = "max" | "1080" | "720" | "480" | "360";
export type CobaltResult = { ok: true; url: string; filename: string | null; kind: "tunnel" | "redirect" } | { ok: false; gone: boolean };
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const TIMEOUT_MS = 10000;
// Cobalt error codes that mean "this post itself can't be fetched" (private, removed, region locked, too long), as opposed to
// "this instance is having a problem". Every instance is still tried; this only picks the message shown when all fail.
const GONE = /content\.(video|post)\.(unavailable|private|age|region)|content\.too_long|link\.(invalid|unsupported)/;

const httpsUrl = (v: unknown) => {
  if (typeof v !== "string") return null;
  try { const u = new URL(v); return u.protocol === "https:" ? u.href : null; } catch { return null; }
};

async function one(instance: string, url: string, quality: CobaltQuality, fetcher: Fetcher): Promise<CobaltResult | "retry"> {
  let r: Response;
  try {
    r = await fetcher(instance, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      // H.264 in MP4 so the file plays everywhere, including iPhones.
      body: JSON.stringify({ url, videoQuality: quality, youtubeVideoCodec: "h264", filenameStyle: "basic", downloadMode: "auto" }),
    });
  } catch { return "retry"; }
  const j = await r.json().catch(() => null) as { status?: string; url?: string; filename?: string; error?: { code?: string }; picker?: Array<{ type?: string; url?: string }> } | null;
  if (!j) return "retry";
  if (j.status === "tunnel" || j.status === "redirect") {
    const link = httpsUrl(j.url);
    return link ? { ok: true, url: link, filename: typeof j.filename === "string" ? j.filename.slice(0, 150) : null, kind: j.status } : "retry";
  }
  if (j.status === "picker") {
    // A carousel: use its first video.
    const v = (j.picker ?? []).find((p) => p.type === "video" && httpsUrl(p.url));
    return v ? { ok: true, url: httpsUrl(v.url)!, filename: null, kind: "redirect" } : { ok: false, gone: true };
  }
  const code = String(j.error?.code ?? "");
  return GONE.test(code) ? { ok: false, gone: true } : "retry";
}

// Tries each instance in turn until one returns a file. Returns { ok: false, gone: true } only when an instance said the post
// itself is unavailable and no other instance could fetch it either.
export async function cobalt(url: string, quality: CobaltQuality = "720", fetcher: Fetcher = fetch, instances = COBALT_INSTANCES): Promise<CobaltResult> {
  let gone = false;
  for (const instance of instances) {
    const r = await one(instance, url, quality, fetcher);
    if (r === "retry") continue;
    if (r.ok) return r;
    gone = true;
  }
  return { ok: false, gone };
}
