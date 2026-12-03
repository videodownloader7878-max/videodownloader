"use client";
// Shows a platform's own official player in an iframe. Watch only: the video plays from the platform's servers and
// nothing is downloaded or relayed by VideoDownloaderZ.
import { EMBED_HOSTS, type Embed } from "@/lib/embed/providers";

const NAME = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", twitter: "X" } as const;
// Second check on the client: only https iframes on the official hosts are ever rendered.
function safeSrc(src: string): string | null {
  try { const u = new URL(src); return u.protocol === "https:" && EMBED_HOSTS.includes(u.hostname) ? u.href : null; } catch { return null; }
}

export default function EmbedPlayer({ embed }: { embed: Embed }) {
  const src = safeSrc(embed.src);
  const name = NAME[embed.provider];
  if (!src) return null;
  return (
    <div className="card embed-card">
      <h3>Watch in {name}’s official player</h3>
      <div className={`embed-frame embed-${embed.provider}`}>
        <iframe
          src={src}
          title={embed.title ? `${name} player: ${embed.title}` : `${name} video player`}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
          allowFullScreen
        />
      </div>
      <p className="cx-note" style={{ marginTop: 10 }}>
        This is {name}’s own player, so the video plays straight from {name}. {name} doesn’t offer a public, permitted way to download other people’s videos, so no MP4 download is offered here. If the player doesn’t load or says the video isn’t available, it may be private, removed or restricted in your region, or {name} may be limiting embedded views for a while.{" "}
        <a href={embed.watchUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>Open on {name}</a>
      </p>
    </div>
  );
}

