// Threads and LinkedIn public posts. Neither platform has a public download API and Cobalt doesn't cover them, so this reads the
// public post page (the same HTML a logged-out visitor gets) and returns the video file the page itself points to
// (og:video tag, <video> tag, LinkedIn's data-sources attribute, or the video list Threads embeds in its page data).
// No login, cookies or private content: a login wall or a missing video simply counts as "can't download".
// The page is fetched only from the platform's own hosts (every redirect hop is re-checked) and file links must be on the
// platform's own media CDN. The file itself is downloaded by the visitor's browser.

export type MetaOption = { label: string; url: string; size: number | null; format: string; direct?: boolean };
export type MetaVideo = { title: string; thumbnail: string | null; options: MetaOption[] };
export type MetaResult = { ok: true; video: MetaVideo } | { ok: false; gone: boolean };
export type MetaKind = "threads" | "linkedin";

export const PAGE_HOST: Record<MetaKind, RegExp> = {
  threads: /(^|\.)threads\.(net|com)$/i,
  linkedin: /(^|\.)linkedin\.com$|^lnkd\.in$/i,
};
export const CDN_HOST: Record<MetaKind, RegExp> = {
  threads: /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i,
  linkedin: /(^|\.)licdn\.com$/i,
};
const NAME: Record<MetaKind, string> = { threads: "Threads", linkedin: "LinkedIn" };
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
// Meta serves its public tags to its own link-preview crawler, so that is tried first for Threads.
const AGENTS: Record<MetaKind, string[]> = {
  threads: ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uagent.php)", CHROME],
  linkedin: [CHROME],
};
const MAX_HTML = 4_000_000, MAX_OPTIONS = 3;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
// Values inside embedded JSON are JSON string literals (\/ , \u0026 and so on).
const unjson = (raw: string) => { try { const v = JSON.parse(`"${raw}"`); return typeof v === "string" ? v : raw; } catch { return raw; } };
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((x) => x !== undefined) ?? null;

// Pure: pulls title, thumbnail and video file links (only on the given CDN) out of a post page.
export function parseVideoMeta(html: string, kind: MetaKind): MetaVideo | null {
  const cdn = CDN_HOST[kind];
  const urls: string[] = [];
  const add = (raw: string | null | undefined, json = false) => {
    if (!raw) return;
    try {
      const u = new URL(decode(json ? unjson(raw) : raw));
      if (u.protocol === "https:" && cdn.test(u.hostname) && !urls.includes(u.href)) urls.push(u.href);
    } catch { /* not a link */ }
  };
  let ogImage: string | null = null, ogTitle: string | null = null;
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const key = (attr(m[0], "property") ?? attr(m[0], "name") ?? "").toLowerCase(), content = attr(m[0], "content");
    if (!content) continue;
    if (key === "og:video" || key === "og:video:url" || key === "og:video:secure_url" || key === "twitter:player:stream") add(content);
    else if (key === "og:image") ogImage = content;
    else if (key === "og:title") ogTitle = content;
  }
  for (const m of html.matchAll(/<(?:video|source)\b[^>]*>/gi)) add(attr(m[0], "src"));
  // LinkedIn: <video data-sources="[{&quot;src&quot;:&quot;https://dms.licdn.com/…&quot;,&quot;type&quot;:&quot;video/mp4&quot;}]">
  for (const m of html.matchAll(/data-sources\s*=\s*"([^"]*)"/gi)) {
    try {
      const list = JSON.parse(decode(m[1]));
      if (Array.isArray(list)) for (const x of list) if (x && typeof x.src === "string" && (!x.type || /mp4/i.test(String(x.type)))) add(x.src);
    } catch { /* ignore */ }
  }
  // Threads page data: "video_versions":[{"type":101,"url":"https:\/\/…"}, …], best quality first.
  for (const m of html.matchAll(/"video_versions":\s*\[(.*?)\]/g)) for (const u of m[1].matchAll(/"url":\s*"((?:\\.|[^"\\])*)"/g)) add(u[1], true);
  if (/VideoObject/.test(html)) for (const m of html.matchAll(/"contentUrl"\s*:\s*"((?:\\.|[^"\\])*)"/g)) add(m[1], true);
  if (!urls.length) return null;
  const pick = urls.slice(0, MAX_OPTIONS);
  const options: MetaOption[] = pick.map((url, i) => ({ label: pick.length === 1 ? "Video" : i === 0 ? "Best quality" : i === 1 ? "Medium quality" : "Lower quality", url, size: null, format: "MP4", direct: true }));
  const thumb = (() => { try { const u = new URL(decode(ogImage ?? "")); return u.protocol === "https:" && cdn.test(u.hostname) ? u.href : null; } catch { return null; } })();
  const title = decode(ogTitle ?? "").replace(/\s+/g, " ").trim().slice(0, 100) || `${NAME[kind]} video`;
  return { title, thumbnail: thumb, options };
}

const isLoginWall = (u: URL) => /^\/(login|checkpoint|authwall|uas\/login|signup)(\/|$)/i.test(u.pathname);
type Fetcher = typeof fetch;
// Fetches the public page (platform hosts only, max 5 redirects) and parses it.
export async function fetchMetaVideo(kind: MetaKind, input: URL, fetcher: Fetcher = fetch): Promise<MetaResult> {
  let sawGone = false;
  for (const ua of AGENTS[kind]) {
    let url = new URL(input.href), res: Response | null = null;
    try {
      for (let hop = 0; hop <= 5; hop++) {
        if (url.protocol !== "https:" || !PAGE_HOST[kind].test(url.hostname) || url.username || url.password || url.port) { res = null; break; }
        if (isLoginWall(url)) { sawGone = true; res = null; break; }
        res = await fetcher(url.href, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000),
          headers: { "User-Agent": ua, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" } });
        const loc = res.headers.get("location");
        if (res.status >= 300 && res.status < 400 && loc) { url = new URL(loc, url); res = null; continue; }
        break;
      }
    } catch { continue; }
    if (!res) continue;
    if (res.status === 404 || res.status === 410) { sawGone = true; continue; }
    if (!res.ok) continue;
    const html = (await res.text()).slice(0, MAX_HTML);
    const video = parseVideoMeta(html, kind);
    if (video) return { ok: true, video };
  }
  return { ok: false, gone: sawGone };
}
