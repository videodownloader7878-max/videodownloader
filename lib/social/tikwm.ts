// tikwm.com: a free public TikTok API (no key, no account; we send no cookies). It returns TikTok's own CDN file links,
// fetched from tikwm's servers, so the links work from the visitor's browser and allow cross-site saving (CORS *).
// The file goes from TikTok's CDN to the visitor, never through Vercel. Same request Social_Media_Downloader uses.
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
export type TikwmVideo = { title: string; author: string | null; thumbnail: string | null; hd: string | null; sd: string | null; hdSize: number | null; sdSize: number | null };
export type TikwmResult = { ok: true; video: TikwmVideo } | { ok: false; gone: boolean };

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";
// Only TikTok and tikwm file hosts are accepted, so a changed or hostile answer can't point the visitor anywhere else.
const MEDIA_HOST = /(^|\.)(tiktokcdn(-us|-eu)?\.com|tiktokv\.(com|us|eu)|tikwm\.com|byteoversea\.com|ibytedtos\.com)$/i;

export function mediaUrl(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const u = new URL(v.startsWith("/") ? `https://www.tikwm.com${v}` : v);
    return u.protocol === "https:" && MEDIA_HOST.test(u.hostname) ? u.href : null;
  } catch { return null; }
}
const num = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function tikwm(url: string, fetcher: Fetcher = fetch): Promise<TikwmResult> {
  let j: { code?: number; msg?: string; data?: Record<string, unknown> } | null = null;
  try {
    const r = await fetcher("https://www.tikwm.com/api/", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA, Origin: "https://www.tikwm.com", Referer: "https://www.tikwm.com/" },
      body: JSON.stringify({ url, count: 12, cursor: 0, hd: 1 }),
    });
    j = await r.json().catch(() => null);
  } catch { return { ok: false, gone: false }; }
  if (!j) return { ok: false, gone: false };
  // code -1 with a message like "Url parsing is failed!" means tikwm could not find the video (removed or private).
  if (j.code !== 0 || !j.data) return { ok: false, gone: j.code === -1 && /pars|not exist|private|removed/i.test(String(j.msg ?? "")) };
  const d = j.data;
  // Photo slideshows have no video file; they are left to the next source.
  if (Array.isArray(d.images) && d.images.length) return { ok: false, gone: false };
  const hd = mediaUrl(d.hdplay), sd = mediaUrl(d.play);
  if (!hd && !sd) return { ok: false, gone: false };
  const author = d.author as { nickname?: unknown; unique_id?: unknown } | undefined;
  const cover = mediaUrl(d.origin_cover) ?? mediaUrl(d.cover);
  return { ok: true, video: { title: text(d.title, 200) ?? "TikTok video", author: text(author?.nickname, 100) ?? text(author?.unique_id, 100), thumbnail: cover,
    hd: hd && hd !== sd ? hd : null, sd, hdSize: num(d.hd_size), sdSize: num(d.size) } };
}

// TikTok's "HD" file is often HEVC (H.265), which some browsers and older PCs can't play, while the standard file is H.264.
// Like Social_Media_Downloader, the first 64 KB of the HD file is read and its codec tag checked. A slow or failed check
// answers "unknown" after 2.5 s, and the buttons stay as they are.
export type Codec = "h264" | "hevc" | "unknown";
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const TAGS: Array<[Codec, number[][]]> = [["h264", ["avc1", "avc2", "avc3", "avc4"].map(ascii)], ["hevc", ["hvc1", "hev1"].map(ascii)]];
function has(bytes: Uint8Array, tag: number[]) {
  outer: for (let i = 0; i <= bytes.length - tag.length; i++) { for (let k = 0; k < tag.length; k++) if (bytes[i + k] !== tag[k]) continue outer; return true; }
  return false;
}
export function codecOf(bytes: Uint8Array): Codec {
  for (const [codec, tags] of TAGS) if (tags.some((t) => has(bytes, t))) return codec;
  return "unknown";
}
export async function videoCodec(url: string, fetcher: Fetcher = fetch): Promise<Codec> {
  try {
    const referer = /(^|\.)tikwm\.com$/i.test(new URL(url).hostname) ? "https://www.tikwm.com/" : "https://www.tiktok.com/";
    const r = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(2500), headers: { Range: "bytes=0-65535", "User-Agent": UA, Referer: referer } });
    if (!r.ok || !r.body) return "unknown";
    // Read at most 64 KB, even if the server ignores the Range header.
    const reader = r.body.getReader(); const parts: Uint8Array[] = []; let n = 0;
    while (n < 65536) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; }
    await reader.cancel().catch(() => {});
    const buf = new Uint8Array(Math.min(n, 65536)); let o = 0;
    for (const p of parts) { const take = p.subarray(0, buf.length - o); buf.set(take, o); o += take.length; if (o >= buf.length) break; }
    return codecOf(buf);
  } catch { return "unknown"; }
}
