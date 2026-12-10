// Single place for canonical URLs and legacy-link fixes, so every page agrees with the host the site is actually served on.
// NEXT_PUBLIC_SITE_URL must be the final host (https://www.videodownloaderz.com): non-www redirects to www, so it must never appear in a canonical.
const siteBase = () => { try { return new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"); } catch { return new URL("http://localhost:3000"); } };
const bare = (h: string) => h.replace(/^www\./i, "").toLowerCase();

// Old / guessed tool URLs that do not exist (they returned 404) -> the real tool page.
export const LEGACY_SLUGS: Record<string, string> = {
  "facebook-video-downloader": "facebook-downloader",
  "instagram-video-downloader": "instagram-downloader",
  "youtube-video-downloader": "youtube-downloader",
};

// Absolute canonical URL on the main host. `override` is a canonical typed in the admin: it is kept, but www/non-www of our own domain is forced to the main host.
export function canon(path: string, override?: string | null): string {
  const b = siteBase();
  try {
    const u = new URL(override || path, b);
    if (bare(u.hostname) === bare(b.hostname)) { u.protocol = b.protocol; u.host = b.host; }
    const p = LEGACY_SLUGS[u.pathname.replace(/^\/|\/$/g, "")];
    if (p && u.host === b.host) u.pathname = `/${p}`;
    return u.toString();
  } catch { return new URL(path, b).toString(); }
}

// Fixes a link found inside CMS HTML: our own apex host -> main host, and legacy tool slugs -> real ones. Other links are left alone.
export function fixHref(href: string | undefined): string | undefined {
  if (!href) return href;
  const b = siteBase();
  try {
    const u = new URL(href, b);
    if (bare(u.hostname) !== bare(b.hostname)) return href;
    const p = LEGACY_SLUGS[u.pathname.replace(/^\/|\/$/g, "")];
    if (p) u.pathname = `/${p}`;
    u.protocol = b.protocol; u.host = b.host;
    // keep relative links relative
    return /^[a-z][a-z0-9+.-]*:|^\/\//i.test(href) ? u.toString() : u.pathname + u.search + u.hash;
  } catch { return href; }
}
