// X (Twitter) public posts: the same JSON that X's own embedded-post widget loads (cdn.syndication.twimg.com/tweet-result).
// No account, cookies or keys. Only public posts work; private, removed, age-restricted or login-only posts come back as a
// "tombstone" or 404, which is reported as "gone" so the caller can fall back to Cobalt and then the official player.
// The file links are X's own video CDN (video.twimg.com), so the browser downloads straight from X and the bytes never pass
// through our server.
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
export type TwitterOption = { label: string; url: string; size: number | null; format: string };
export type TwitterVideo = { title: string; author: string | null; thumbnail: string | null; options: TwitterOption[] };
export type TwitterResult = { ok: true; video: TwitterVideo } | { ok: false; gone: boolean };

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";
const TIMEOUT_MS = 6000;
// Only X's own media hosts are accepted, so a changed or hostile answer can't point the visitor anywhere else.
const MEDIA_HOST = /(^|\.)twimg\.com$/i;
const TWEET_ID = /^\d{5,25}$/;
const MAX_OPTIONS = 4;

// Tweet IDs from /<user>/status/<id>, /i/status/<id>, /i/web/status/<id> and /<user>/statuses/<id>.
export function twitterId(u: URL): string | null {
  const m = u.pathname.match(/\/status(?:es)?\/(\d{5,25})(?:\/|$)/);
  return m && TWEET_ID.test(m[1]) ? m[1] : null;
}

// The endpoint expects a token derived from the ID (the same formula X's own embed script uses).
export function syndicationToken(id: string): string {
  return ((Number(id) / 1e15) * Math.PI).toString(6 ** 2).replace(/(0+|\.)/g, "");
}

const mediaUrl = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  try { const u = new URL(v); return u.protocol === "https:" && MEDIA_HOST.test(u.hostname) ? u.href : null; } catch { return null; }
};

type Variant = { content_type?: unknown; bitrate?: unknown; url?: unknown };
type Detail = { type?: unknown; media_url_https?: unknown; video_info?: { variants?: Variant[] } };

// ".../vid/avc1/1280x720/x.mp4" or ".../vid/1280x720/x.mp4" -> 720 (the smaller side, so vertical videos are labelled right).
function heightOf(url: string): number | null {
  const m = url.match(/\/(\d{2,5})x(\d{2,5})\//);
  return m ? Math.min(Number(m[1]), Number(m[2])) : null;
}

export function videoFromTweet(j: unknown): TwitterVideo | null {
  const t = j as { text?: unknown; user?: { screen_name?: unknown }; mediaDetails?: Detail[]; video?: { variants?: Variant[] } } | null;
  if (!t || typeof t !== "object") return null;
  const d = (t.mediaDetails ?? []).find((x) => (x?.type === "video" || x?.type === "animated_gif") && x.video_info?.variants?.length);
  const variants = d?.video_info?.variants ?? [];
  const mp4 = variants
    .filter((v) => v?.content_type === "video/mp4")
    .map((v) => ({ url: mediaUrl(v.url), bitrate: typeof v.bitrate === "number" ? v.bitrate : 0 }))
    .filter((v): v is { url: string; bitrate: number } => !!v.url)
    .sort((a, b) => b.bitrate - a.bitrate);
  if (!mp4.length) return null;
  const seen = new Set<string>();
  const options: TwitterOption[] = [];
  for (const v of mp4) {
    const h = heightOf(v.url);
    const label = h ? `${h}p` : options.length === 0 ? "Best quality" : "Lower quality";
    if (seen.has(label)) continue;
    seen.add(label);
    options.push({ label, url: v.url, size: null, format: "MP4" });
    if (options.length >= MAX_OPTIONS) break;
  }
  const raw = typeof t.text === "string" ? t.text : "";
  const title = raw.replace(/https?:\/\/t\.co\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 100) || "X video";
  const name = typeof t.user?.screen_name === "string" && /^\w{1,30}$/.test(t.user.screen_name) ? `@${t.user.screen_name}` : null;
  return { title, author: name, thumbnail: mediaUrl(d?.media_url_https), options };
}

export async function twitterVideo(id: string, fetcher: Fetcher = fetch): Promise<TwitterResult> {
  if (!TWEET_ID.test(id)) return { ok: false, gone: false };
  const api = `https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${syndicationToken(id)}`;
  try {
    const r = await fetcher(api, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", headers: { accept: "application/json", "user-agent": UA } });
    if (r.status === 404) return { ok: false, gone: true };
    if (!r.ok) return { ok: false, gone: false };
    const j = (await r.json().catch(() => null)) as { __typename?: unknown } | null;
    if (!j || j.__typename === "TweetTombstone") return { ok: false, gone: true };
    const video = videoFromTweet(j);
    // A post without a video (text or photos only) can't be downloaded as a video.
    return video ? { ok: true, video } : { ok: false, gone: true };
  } catch { return { ok: false, gone: false }; }
}
