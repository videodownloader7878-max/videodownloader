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
