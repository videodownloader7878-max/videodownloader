"use client";
/* eslint-disable @next/next/no-img-element -- blob: previews cannot use next/image */
import { useEffect, useRef, useState } from "react";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import { IMAGE_EXT, LIMITS, baseName, extOf, fmtSize, head, savedPct, sniff } from "@/lib/compressors/limits";
import { compressImage, type ImgType } from "@/lib/compressors/imageCore";

type Item = { id: number; file: File; thumb: string; status: "wait" | "work" | "done" | "same" | "err"; msg?: string; out?: { blob: Blob; url: string; name: string; w: number; h: number } };
const MIME: Record<string, ImgType> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const EXT_OF: Record<ImgType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const ERR: Record<string, string> = { decode: "This image could not be read. It may be damaged.", format: "Your browser cannot create this format. Try JPG or keep the original format.", canvas: "Your browser could not process this image." };
let seq = 0;

export default function ImageCompressor() {
  const [items, setItems] = useState<Item[]>([]);
  const [quality, setQuality] = useState(80);
  const [toWebp, setToWebp] = useState(false);
  const [resize, setResize] = useState(false);
  const [maxSide, setMaxSide] = useState(1920);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");
  const [sel, setSel] = useState<number | null>(null);
  const urls = useObjectUrls();
  const worker = useRef<Worker | null>(null);
  const cancelled = useRef(false);
  useEffect(() => () => { worker.current?.terminate(); }, []);

  async function pick(files: File[]) {
    setError("");
    const room = LIMITS.imageCount - items.length;
    if (files.length > room) setError(`You can add up to ${LIMITS.imageCount} images at a time. Extra files were ignored.`);
    const next: Item[] = [];
    for (const f of files.slice(0, Math.max(0, room))) {
      const ext = extOf(f.name);
      const base = { id: ++seq, file: f, thumb: urls.make(f) };
      if (!IMAGE_EXT.includes(ext)) { next.push({ ...base, status: "err", msg: "Only JPG, PNG and WebP images are supported." }); continue; }
      if (f.size === 0) { next.push({ ...base, status: "err", msg: "This file is empty." }); continue; }
      if (f.size > LIMITS.image) { next.push({ ...base, status: "err", msg: `Too large (${fmtSize(f.size)}). The limit is ${fmtSize(LIMITS.image)} per image.` }); continue; }
      const kind = sniff(await head(f));
      if (kind === "unknown") { next.push({ ...base, status: "err", msg: "This does not look like a valid image. The file may be damaged or renamed." }); continue; }
      next.push({ ...base, status: "wait" });
    }
    setItems((p) => [...p, ...next]);
  }
  const patch = (id: number, p: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const reset = () => { cancelled.current = true; worker.current?.terminate(); worker.current = null; urls.revokeAll(); setItems([]); setSel(null); setDone(0); setError(""); setBusy(false); };

  function encode(f: File, o: { type: ImgType; quality: number; maxSide: number }): Promise<{ blob: Blob; width: number; height: number }> {
    // Web Worker keeps the page responsive; fall back to the main thread where OffscreenCanvas is missing.
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return compressImage(f, o);
    if (!worker.current) worker.current = new Worker(new URL("./imageWorker.ts", import.meta.url));
    const w = worker.current; const id = ++seq;
    return new Promise((resolve, reject) => {
      const on = (e: MessageEvent) => { if (e.data.id !== id) return; w.removeEventListener("message", on); e.data.error ? reject(new Error(e.data.error)) : resolve(e.data); };
      w.addEventListener("message", on);
      w.postMessage({ id, file: f, ...o });
    });
  }

  async function run() {
    const todo = items.filter((i) => i.status === "wait");
    if (!todo.length) return;
    setBusy(true); setError(""); setDone(0); cancelled.current = false;
    const g = await allowStart("image-compressor");
    if (!g.ok) { setBusy(false); setError(g.error); return; }
    let n = 0;
    for (const it of todo) {
      if (cancelled.current) break;
      patch(it.id, { status: "work" });
      const srcType = MIME[extOf(it.file.name)];
      const type: ImgType = toWebp ? "image/webp" : srcType;
      try {
        const r = await encode(it.file, { type, quality: quality / 100, maxSide: resize ? maxSide : 0 });
        if (r.blob.size >= it.file.size) patch(it.id, { status: "same", msg: "Already well optimized. The original is smaller, so nothing was changed." });
        else { const name = `${baseName(it.file.name)}-compressed.${EXT_OF[type]}`; patch(it.id, { status: "done", out: { blob: r.blob, url: urls.make(r.blob), name, w: r.width, h: r.height } }); }
      } catch (e) { patch(it.id, { status: "err", msg: ERR[(e as Error).message] ?? "Compression failed for this image." }); }
      setDone(++n);
    }
    setBusy(false);
  }

  async function zipAll() {
    const { zip } = await import("fflate");
    const data: Record<string, Uint8Array> = {}; const used = new Set<string>();
    for (const i of items) if (i.out) { let n = i.out.name; for (let k = 2; used.has(n); k++) n = n.replace(/(\.\w+)$/, `-${k}$1`); used.add(n); data[n] = new Uint8Array(await i.out.blob.arrayBuffer()); }
    zip(data, { level: 0 }, (err, out) => { if (err) { setError("Could not create the ZIP file."); return; } const u = urls.make(new Blob([out as BlobPart], { type: "application/zip" })); const a = document.createElement("a"); a.href = u; a.download = "compressed-images.zip"; a.click(); });
  }

  const ready = items.filter((i) => i.status === "wait").length;
  const outs = items.filter((i) => i.out);
  const totOrig = outs.reduce((s, i) => s + i.file.size, 0), totOut = outs.reduce((s, i) => s + (i.out?.blob.size ?? 0), 0);
  const cur = items.find((i) => i.id === sel);
  return (<div className="result">
    <Dropzone accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple disabled={busy} title="Drag & drop images here" hint={`or tap to choose · JPG, PNG, WebP · up to ${LIMITS.imageCount} images, ${fmtSize(LIMITS.image)} each`} label="Choose images or drop them here" onFiles={pick} />
    <div className="cz-grid2">
      <div className="card"><h3>Quality: {quality}%</h3>
        <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(+e.target.value)} disabled={busy} aria-label="Quality percent" style={{ width: "100%" }} />
        <p className="cz-mut">Lower quality means a smaller file. PNG is lossless, so for big savings convert it to WebP.</p>
        <label className="cz-chk"><input type="checkbox" checked={toWebp} onChange={(e) => setToWebp(e.target.checked)} disabled={busy} />Convert to WebP (usually smaller; not every old app opens WebP)</label></div>
      <div className="card"><h3>Dimensions</h3>
        <label className="cz-chk"><input type="checkbox" checked={resize} onChange={(e) => setResize(e.target.checked)} disabled={busy} />Resize so the longest side is at most</label>
        <input className="cz-num" type="number" min={100} max={8000} value={maxSide} onChange={(e) => setMaxSide(Math.max(100, Math.min(8000, +e.target.value || 100)))} disabled={busy || !resize} aria-label="Longest side in pixels" /> <span className="cz-mut">px</span>
        <p className="cz-mut">By default the original width and height are kept. Compressing removes photo metadata such as camera data and location.</p></div>
    </div>
    <div className="cz-row"><button className="btn" onClick={run} disabled={busy || !ready}>{busy ? "Compressing…" : ready > 1 ? `Compress ${ready} images` : "Compress image"}</button>
      {items.length > 0 && <button className="btn alt" onClick={reset}>{busy ? "Cancel" : "Clear all"}</button>}</div>
    {busy && <Progress pct={Math.round((done / Math.max(1, items.filter((i) => i.status !== "err").length)) * 100)} label="Compressing images" />}
    {error && <p className="warn" role="alert">{error}</p>}
    {items.length > 0 && <div className="card"><h3>Your images</h3><ul className="cz-list">{items.map((i) => (
      <li key={i.id}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cz-th" src={i.thumb} alt="" width={56} height={56} />
        <div className="cz-meta"><b>{i.file.name}</b>
          <span className="cz-mut">{fmtSize(i.file.size)}{i.out ? ` → ${fmtSize(i.out.blob.size)} (${savedPct(i.file.size, i.out.blob.size)}% smaller · ${i.out.w}×${i.out.h})` : ""}{i.status === "wait" ? " · ready" : i.status === "work" ? " · working…" : ""}</span>
          {i.msg && <span className={i.status === "err" ? "cz-bad" : "cz-mut"}>{i.msg}</span>}</div>
        {i.out && <div className="cz-row"><button className="btn alt" onClick={() => setSel(sel === i.id ? null : i.id)}>{sel === i.id ? "Hide" : "Compare"}</button><a className="btn" href={i.out.url} download={i.out.name}>⬇ Download</a></div>}
      </li>))}</ul></div>}
    {cur?.out && <div className="card"><h3>Before and after</h3><div className="cz-pair">
      <figure>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={cur.thumb} alt="Original" /><figcaption>Original · {fmtSize(cur.file.size)}</figcaption></figure>
      <figure>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={cur.out.url} alt="Compressed" /><figcaption>Compressed · {fmtSize(cur.out.blob.size)}</figcaption></figure></div></div>}
    {outs.length > 0 && <div className="card"><h3>Done</h3><Compare orig={totOrig} out={totOut} extra={`${outs.length} image${outs.length === 1 ? "" : "s"}`} />
      {outs.length > 1 && <p style={{ margin: "12px 0 0" }}><button className="btn" onClick={zipAll}>⬇ Download all as ZIP</button></p>}</div>}
    <p className="cz-mut">Your images are compressed in your browser and are never uploaded to our servers. Originals are never changed.</p>
  </div>);
}
