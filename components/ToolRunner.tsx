"use client";
import { useEffect, useRef, useState } from "react";
import { validateUrl } from "@/lib/adapters";
import { UNAVAILABLE_EVENT } from "@/lib/toolMessages";
import { downloadMedia, DownloadError, MAX_BLOB_BYTES, safeFilename } from "@/lib/download-utils";
import EmbedPlayer from "@/components/EmbedPlayer";
import { EMBED_SLUGS, type Embed } from "@/lib/embed/providers";
type Option = { label: string; url: string; size: number | null; format: string; direct?: boolean };
type Download = { title: string; thumbnail: string | null; options: Option[]; via?: "server" | "service" };
type Result = { platform: string; preview: { title: string; author: string | null; thumbnail: string | null } | null; limitation: string; alternatives: string[]; download?: Download | null; embed?: Embed | null; notice?: string };
const fmtSize = (n: number | null) => (n == null ? "" : n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export default function ToolClient({ slug, platform }: { slug: string; platform: string }) {
  const [value, setValue] = useState(""); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [res, setRes] = useState<Result | null>(null);
  const [saving, setSaving] = useState(""); const [notice, setNotice] = useState<{ text: string; url?: string } | null>(null);
  const auto = useRef(false);
  async function check(input = value) {
    setError(""); setRes(null); setNotice(null);
    if (!validateUrl(slug, input)) { setError(`Enter a full https:// link from ${platform}.`); return; }
    setBusy(true);
    try {
      const r = await fetch(slug === "youtube-downloader" ? "/api/youtube/resolve" : "/api/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, url: input }) });
      const j = await r.json();
      if (r.status === 503 && j.unavailable) { setBusy(false); window.dispatchEvent(new CustomEvent(UNAVAILABLE_EVENT, { detail: { slug, message: j.message ?? null } })); return; }
      if (!r.ok) setError(j.error ?? "Something went wrong. Try again."); else setRes(j);
    } catch { setError("Network error. Check your connection and try again."); }
    setBusy(false);
  }
  // A link handed over from the homepage (?url=) is filled in and checked straight away.
  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("url");
    if (u && !auto.current) { auto.current = true; setValue(u); void check(u); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Saves with a proper file name when the file fits in memory (also when the size is unknown: downloadMedia stops at
  // 100 MB while streaming). Files known to be larger follow the plain link so the browser streams them to disk.
  async function save(e: React.MouseEvent, o: Option, title: string, via?: Download["via"]) {
    // Links straight to the platform's own file (other sites don't allow saving from here): the browser follows the plain link.
    if (o.direct || (o.size && o.size > MAX_BLOB_BYTES)) return;
    e.preventDefault(); setNotice(null); setSaving(o.url);
    // Some download services send the file without a content type; the button says MP4, so it is saved as one.
    // The title is shortened so the quality label survives the 80-character name limit (HD and SD get different names).
    const name = via ? `${title.slice(0, 50).trim()} ${o.label}` : `${title} ${o.label}`;
    try { await downloadMedia(o.url, safeFilename(name), via === "service" ? (o.format === "MP3" ? "audio/mpeg" : "video/mp4") : undefined); }
    catch (err) {
      if (err instanceof DownloadError && (err.reason === "cors" || err.reason === "size")) setNotice({ text: `${err.message} Open the file directly instead:`, url: o.url });
      else setNotice({ text: err instanceof Error ? err.message : "Download failed.", url: o.url });
    } finally { setSaving(""); }
  }
  const dl = res?.download && res.download.options.length ? res.download : null;
  return (<>
    <div className="field"><input value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} type="url" placeholder={`Paste your ${platform} link here…`} aria-label={`${platform} link`} />
      <button className="btn" onClick={() => check()} disabled={busy}>{busy ? "Checking…" : "Check link"}</button></div>
    {error && <p className="warn" role="alert">{error}</p>}
    {res && <div className="result" role="status" aria-live="polite">
      {res.preview && <div className="card prev">{res.preview.thumbnail && /* eslint-disable-next-line @next/next/no-img-element */ <img src={res.preview.thumbnail} alt="" referrerPolicy="no-referrer" />}
        <div><b>{res.preview.title}</b>{res.preview.author && <div style={{ color: "var(--mut)", fontSize: 13 }}>{res.preview.author}</div>}</div></div>}
      {dl ? (<div className="card dl-card"><h3>Your video is ready</h3>
        <div className="dl-opts">{dl.options.map((o) => (
          <a key={o.url} className="btn" href={o.url} download target="_blank" rel="noopener noreferrer" onClick={(e) => save(e, o, dl.title, dl.via)} aria-busy={saving === o.url} style={{ justifyContent: "center" }}>
            {saving === o.url ? "Saving…" : `⬇ Download ${o.label} · ${o.format}${o.size ? ` · ${fmtSize(o.size)}` : ""}`}</a>))}</div>
        {notice && <p className="warn" role="alert">{notice.text} {notice.url && <a href={notice.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>Open file</a>}</p>}
        <p className="cx-note" style={{ marginTop: 10 }}>{dl.via === "server" ? `The file is fetched from ${platform} and passed straight to your device; VideoDownloaderZ doesn’t store it. HD files are prepared while they download, which can take a minute.` : dl.via === "service" && !dl.options.every((o) => o.direct) ? `The file is prepared by a free public download service and saved straight to your device; VideoDownloaderZ doesn’t store it. Larger videos can take a moment to start.` : `The file downloads straight from ${platform} to your device.`} If it opens in a player instead, use “Save video as…” (press and hold on a phone). Download only videos you own or have permission to use.</p>
      </div>) : res.embed ? (<>
        {res.notice && <p className="warn" role="alert">{res.notice}</p>}
        <EmbedPlayer embed={res.embed} />
        <div className="card"><h3>Official ways to save or share</h3><ul>{res.alternatives.map((a) => <li key={a}>{a}</li>)}</ul></div>
      </>) : (<>
        <div className="card"><h3>{EMBED_SLUGS[slug] ? "This video can’t be shown" : "Download isn’t available for this link"}</h3><p style={{ margin: 0, fontSize: 14 }}>{res.limitation}</p></div>
        <div className="card"><h3>Official alternatives</h3><ul>{res.alternatives.map((a) => <li key={a}>{a}</li>)}</ul></div>
      </>)}
    </div>}
  </>);
}

