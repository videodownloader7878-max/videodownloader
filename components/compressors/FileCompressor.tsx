"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { AsyncGzip, AsyncZipDeflate, Zip, unzip, zip } from "fflate";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import { LIMITS, baseName, extOf, fmtSize, hintFor } from "@/lib/compressors/limits";

type Fmt = "zip" | "gzip";
const LEVELS = { fast: 1, balanced: 6, smallest: 9 } as const;
type Lvl = keyof typeof LEVELS;
const LV = LEVELS as Record<Lvl, 1 | 6 | 9>;
const CHUNK = 1024 * 1024;

export default function FileCompressor() {
  const [files, setFiles] = useState<File[]>([]);
  const [fmt, setFmt] = useState<Fmt>("zip");
  const [lvl, setLvl] = useState<Lvl>("balanced");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [out, setOut] = useState<{ url: string; name: string; size: number; list?: string[] } | null>(null);
  const cancelled = useRef(false);
  const urls = useObjectUrls();
  const total = files.reduce((s, f) => s + f.size, 0);
  const recompress = files.length === 1 && extOf(files[0].name) === "zip";

  function pick(list: File[]) {
    urls.revokeAll(); setOut(null); setError(""); setNotice(""); setPct(0);
    const ok: File[] = []; const bad: string[] = [];
    for (const f of [...files, ...list]) {
      if (f.size === 0) { bad.push(`${f.name} is empty or a folder (folders cannot be added; select the files inside).`); continue; }
      ok.push(f);
    }
    if (ok.length > LIMITS.fileCount) bad.push(`You can add up to ${LIMITS.fileCount} files at a time.`);
    const kept = ok.slice(0, LIMITS.fileCount);
    if (kept.reduce((s, f) => s + f.size, 0) > LIMITS.file) { setError(`The total size is over ${fmtSize(LIMITS.file)}, the limit for in-browser compression.`); return; }
    setFiles(kept); if (bad.length) setError(bad.join(" "));
    if (kept.length !== 1) setFmt("zip");
  }

  async function run() {
    if (!files.length) return;
    setBusy(true); setError(""); setNotice(""); setPct(0); setOut(null); cancelled.current = false;
    const gate = await allowStart("file-compressor");
    if (!gate.ok) { setBusy(false); setError(gate.error); return; }
    const level = LV[lvl];
    try {
      let blob: Blob, name: string, list: string[] | undefined;
      if (recompress) {
        // Re-pack an existing ZIP at the chosen level. A size cap stops "zip bombs" that expand enormously.
        const src = new Uint8Array(await files[0].arrayBuffer());
        let sum = 0, tooBig = false;
        const entries = await new Promise<Record<string, Uint8Array>>((res, rej) => unzip(src, { filter: (f) => { if (f.name.endsWith("/")) return false; sum += f.originalSize; if (sum > LIMITS.unzipTotal) { tooBig = true; return false; } return !f.name.split("/").includes(".."); } }, (e, d) => (e ? rej(e) : res(d))));
        if (tooBig) throw new Error("bomb");
        const data: Record<string, [Uint8Array, { level: 1 | 6 | 9 }]> = {};
        for (const [n, d] of Object.entries(entries)) data[n] = [d, { level }];
        if (!Object.keys(data).length) throw new Error("emptyzip");
        setPct(50);
        const packed = await new Promise<Uint8Array>((res, rej) => zip(data, {}, (e, d) => (e ? rej(e) : res(d))));
        blob = new Blob([packed as unknown as BlobPart], { type: "application/zip" }); name = `${baseName(files[0].name)}-recompressed.zip`; list = Object.keys(data);
      } else {
        const parts: Uint8Array[] = []; let done = 0;
        const finished = new Promise<void>((res, rej) => {
          const sink = (e: unknown, c: Uint8Array, fin: boolean) => { if (e) return rej(e); parts.push(c); if (fin) res(); };
          const feed = async (f: File, push: (c: Uint8Array, final: boolean) => void) => {
            const r = f.stream().getReader();
            for (;;) { if (cancelled.current) throw new Error("cancel"); const { value, done: d } = await r.read(); if (d) break; for (let o = 0; o < value.length; o += CHUNK) { push(value.slice(o, o + CHUNK), false); /* copy: fflate hands the buffer to its worker, which would empty the other slices */ done += Math.min(CHUNK, value.length - o); setPct(Math.min(99, Math.round((done / total) * 100))); } await new Promise((x) => setTimeout(x)); }
            push(new Uint8Array(0), true);
          };
          (async () => {
            if (fmt === "gzip") { const g = new AsyncGzip({ level, filename: files[0].name }); g.ondata = sink; await feed(files[0], (c, fin) => g.push(c, fin)); }
            else {
              const z = new Zip(sink); const used = new Set<string>();
              for (const f of files) { let n = f.name; for (let k = 2; used.has(n); k++) n = f.name.replace(/(\.[^.]*)?$/, `-${k}$1`); used.add(n);
                const e = new AsyncZipDeflate(n, { level }); z.add(e); await feed(f, (c, fin) => e.push(c, fin)); }
              z.end();
            }
          })().catch(rej);
        });
        await finished;
        blob = new Blob(parts as unknown as BlobPart[], { type: fmt === "zip" ? "application/zip" : "application/gzip" });
        name = fmt === "zip" ? `${files.length === 1 ? baseName(files[0].name) : "compressed-files"}.zip` : `${files[0].name}.gz`; list = fmt === "zip" ? files.map((f) => f.name) : undefined;
      }
      setPct(100);
      if (blob.size >= total) setNotice("The result is not smaller than the original. This usually means the files are already compressed (videos, photos, archives, Office files). Nothing is lost, but there is no saving.");
      setOut({ url: urls.make(blob), name, size: blob.size, list });
    } catch (e) {
      const m = (e as Error).message || "";
      if (m === "cancel") setNotice("Cancelled.");
      else if (m === "bomb") setError(`This ZIP expands to more than ${fmtSize(LIMITS.unzipTotal)}, so it was not processed.`);
      else if (m === "emptyzip") setError("This ZIP has no files inside.");
      else if (recompress) setError("This ZIP could not be read. It may be damaged, encrypted or in an unsupported variant.");
      else setError("Compression failed. A file may be unreadable or too big for this device's memory.");
    } finally { setBusy(false); }
  }

  const hints = files.map((f) => ({ f, h: hintFor(extOf(f.name)) })).filter((x) => x.h);
  return (<div className="result">
    <Dropzone accept="*/*" multiple disabled={busy} title="Drag & drop files here" hint={`or tap to choose · any file · up to ${LIMITS.fileCount} files, ${fmtSize(LIMITS.file)} in total`} label="Choose files or drop them here" onFiles={pick} />
    {files.length > 0 && <div className="card"><h3>Your files ({fmtSize(total)})</h3><ul className="cz-list">{files.map((f, i) => <li key={`${f.name}-${i}`}><div className="cz-meta"><b>{f.name}</b><span className="cz-mut">{fmtSize(f.size)}</span></div><button className="btn alt" onClick={() => setFiles(files.filter((_, j) => j !== i))} disabled={busy} aria-label={`Remove ${f.name}`}>Remove</button></li>)}</ul></div>}
    {hints.length > 0 && <div className="cz-note" role="status"><b>Heads up:</b> some of these formats are already compressed.<ul>{hints.map(({ f, h }) => <li key={f.name}>{f.name}: {h!.text}{h!.to && <> <Link href={h!.to}>Open the tool →</Link></>}</li>)}</ul></div>}
    {recompress && <p className="cz-note" role="status">This is a ZIP file. It will be unpacked in memory and re-packed at the level you choose. Savings are often small.</p>}
    <div className="cz-grid2">
      <div className="card"><h3>Format</h3><div className="cz-seg" role="radiogroup" aria-label="Output format">
        <label><input type="radio" name="fmt" checked={fmt === "zip"} onChange={() => setFmt("zip")} disabled={busy} />ZIP<small>works everywhere</small></label>
        <label><input type="radio" name="fmt" checked={fmt === "gzip"} onChange={() => setFmt("gzip")} disabled={busy || files.length !== 1 || recompress} />GZIP<small>one file only</small></label></div></div>
      <div className="card"><h3>Compression level</h3><div className="cz-seg" role="radiogroup" aria-label="Compression level">
        {(Object.keys(LEVELS) as Lvl[]).map((l) => <label key={l}><input type="radio" name="lvl" checked={lvl === l} onChange={() => setLvl(l)} disabled={busy} />{l === "fast" ? "Fast" : l === "balanced" ? "Balanced" : "Smallest"}<small>level {LEVELS[l]}</small></label>)}</div></div></div>
    <div className="cz-row"><button className="btn" onClick={run} disabled={!files.length || busy}>{busy ? "Compressing…" : recompress ? "Re-compress ZIP" : fmt === "zip" ? "Create ZIP" : "Create GZIP"}</button>{busy && <button className="btn alt" onClick={() => { cancelled.current = true; }}>Cancel</button>}</div>
    {busy && <Progress pct={pct} label="Compressing" />}
    {error && <p className="warn" role="alert">{error}</p>}
    {notice && <p className="cz-note" role="status">{notice}</p>}
    {out && <div className="card"><h3>Done</h3><Compare orig={total} out={out.size} />
      {out.list && out.list.length > 0 && <details><summary>{out.list.length} file{out.list.length === 1 ? "" : "s"} inside</summary><ul className="cz-mut">{out.list.slice(0, 50).map((n) => <li key={n}>{n}</li>)}</ul></details>}
      <p style={{ margin: "12px 0 0" }}><a className="btn" href={out.url} download={out.name}>⬇ Download {out.name}</a></p></div>}
    <p className="cz-mut">Files are compressed in your browser and are never uploaded to our servers. Your originals are not changed. RAR and 7z are not supported. Not every file can shrink: already-compressed formats gain little.</p>
  </div>);
}
