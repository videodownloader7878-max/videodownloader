// Instagram public embed page (/p/<code>/embed/captioned/): the page Instagram serves so posts can be embedded on other sites.
// For public posts it often carries the post data, including the video file link, without a login. Logged out, no cookies.
// Instagram sometimes answers a server with a login page instead; then this returns null and the next source is used.
// Port of Social_Media_Downloader's tryInstagramEmbed (contextJSON / shortcode_media parsing).
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
export type IgVideo = { url: string; title: string; author: string | null; thumbnail: string | null };
type Media = { is_video?: boolean; video_url?: string; display_url?: string; owner?: { username?: string };
  edge_media_to_caption?: { edges?: Array<{ node?: { text?: string } }> }; edge_sidecar_to_children?: { edges?: Array<{ node?: Media }> } };

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";
const CDN = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i;
const cdnUrl = (v: unknown) => {
  if (typeof v !== "string") return null;
  try { const u = new URL(v); return u.protocol === "https:" && CDN.test(u.hostname) ? u.href : null; } catch { return null; }
};

// Reads the JSON object that starts at `start`, honouring strings and escapes.
function balanced(text: string, start: number): string | null {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === "{") depth++; else if (c === "}" && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

export function extractMedia(html: string): Media | null {
  // 1) "contextJSON":"<JSON encoded as a string>"
  let from = 0;
  for (;;) {
    const idx = html.indexOf('"contextJSON":', from);
    if (idx === -1) break;
    const q = html.indexOf('"', idx + 14);
    if (q === -1) break;
    let i = q + 1, esc = false;
    for (; i < html.length; i++) { const c = html[i]; if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') break; }
    from = i + 1;
    try {
      const obj = JSON.parse(JSON.parse(html.slice(q, i + 1)) as string) as { gql_data?: { shortcode_media?: Media }; context?: { media?: Media } };
      const m = obj?.gql_data?.shortcode_media ?? obj?.context?.media;
      if (m) return m;
    } catch { /* try the next one */ }
  }
  // 2) a plain "shortcode_media":{...} object
  const k = html.indexOf('"shortcode_media":');
  if (k !== -1) {
    const b = html.indexOf("{", k + 18);
    const json = b !== -1 ? balanced(html, b) : null;
    if (json) try { return JSON.parse(json) as Media; } catch { /* not JSON */ }
  }
  return null;
}

export function videoFromMedia(m: Media): IgVideo | null {
  const first = m.edge_sidecar_to_children?.edges?.map((e) => e?.node).find((n) => n?.is_video && cdnUrl(n.video_url));
  const url = cdnUrl(m.is_video ? m.video_url : first?.video_url);
  if (!url) return null;
  const user = typeof m.owner?.username === "string" ? m.owner.username.slice(0, 60) : null;
  const caption = m.edge_media_to_caption?.edges?.[0]?.node?.text?.replace(/\s+/g, " ").trim().slice(0, 100);
  return { url, title: caption || (user ? `Instagram video by @${user}` : "Instagram video"), author: user ? `@${user}` : null, thumbnail: cdnUrl(m.display_url) };
}

export async function instagramEmbedVideo(kind: "p" | "reel", code: string, fetcher: Fetcher = fetch): Promise<IgVideo | null> {
  try {
    const r = await fetcher(`https://www.instagram.com/${kind}/${code}/embed/captioned/`, {
      cache: "no-store", signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9",
        "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "none" },
    });
    if (!r.ok) return null;
    const m = extractMedia(await r.text());
    return m ? videoFromMedia(m) : null;
  } catch { return null; }
}
