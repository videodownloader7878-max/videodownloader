"use client";
import { useEffect, useRef, useState } from "react";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import { LIMITS, baseName, extOf, fmtSize, head, sniff } from "@/lib/compressors/limits";

type Mode = "safe" | "balanced" | "strong";
type Level = "low" | "medium" | "high";"use client";
import { useEffect, useRef, useState } from "react";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import { LIMITS, baseName, extOf, fmtSize, head, sniff } from "@/lib/compressors/limits";

type Mode = "safe" | "balanced" | "strong";
type Level = "low" | "medium" | "high";
// Balanced: JPEG quality + longest image side. Strong: render scale (1 = 72 dpi) + JPEG quality.
const BAL = { low: { q: 0.8, side: 2400 }, medium: { q: 0.65, side: 1600 }, high: { q: 0.5, side: 1200 } } as const;
const STR = { low: { scale: 1.5, q: 0.8 }, medium: { scale: 1.2, q: 0.65 }, high: { scale: 1, q: 0.5 } } as const;
type PdfJs = { GlobalWorkerOptions: { workerSrc: string }; getDocument: (o: { data: Uint8Array }) => { promise: Promise<PdfDoc> } };
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage>; destroy: () => Promise<void> };
type PdfPage = { getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> }; cleanup: () => void };

let pdfjs: Promise<PdfJs> | null = null;
// pdf.js is copied to /public/pdfjs at install time (scripts/copy-compressor-assets.mjs) and loaded only when Strong mode is used.
function loadPdfJs(): Promise<PdfJs> {
  if (pdfjs) return pdfjs;
  pdfjs = new Promise((res, rej) => {
    const w = window as unknown as { pdfjsLib?: PdfJs };
    const ready = () => { w.pdfjsLib!.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.js"; res(w.pdfjsLib!); };
    if (w.pdfjsLib) return ready();
    const s = document.createElement("script"); s.src = "/pdfjs/pdf.min.js"; s.onload = ready; s.onerror = () => { pdfjs = null; rej(new Error("pdfjs")); };
    document.head.appendChild(s);
  });
  return pdfjs;
}
const toBlob = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));

export default function PdfCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [mode, setMode] = useState<Mode>("safe");
  const [level, setLevel] = useState<Level>("medium");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [out, setOut] = useState<{ url: string; name: string; size: number } | null>(null);
  const [info, setInfo] = useState("");
  const cancelled = useRef(false);
  const urls = useObjectUrls();
  useEffect(() => () => { cancelled.current = true; }, []);

  async function pick(files: File[]) {
    urls.revokeAll(); setOut(null); setError(""); setNotice(""); setInfo(""); setPct(0); setFile(null); setSrc("");
    const f = files[0];
    if (!f) return;
    if (extOf(f.name) !== "pdf" && f.type !== "application/pdf") { setError("Choose a PDF file."); return; }
    if (f.size === 0) { setError("This file is empty."); return; }
    if (f.size > LIMITS.pdf) { setError(`This PDF is too large (${fmtSize(f.size)}). The limit is ${fmtSize(LIMITS.pdf)}.`); return; }
    if (sniff(await head(f)) !== "pdf") { setError("This does not look like a valid PDF. The file may be damaged or renamed."); return; }
    setFile(f); setSrc(urls.make(f));
  }

  async function run() {
    if (!file) return;
    setBusy(true); setError(""); setNotice(""); setInfo(""); setPct(0); setOut(null); cancelled.current = false;
    const gate = await allowStart("pdf-compressor");
    if (!gate.ok) { setBusy(false); setError(gate.error); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { PDFDocument, PDFName, PDFNumber, PDFDict, PDFRawStream } = await import("pdf-lib");
      let result: Uint8Array;
      if (mode === "strong") {
        const lib = await loadPdfJs();
        let doc: PdfDoc;
        try { doc = await lib.getDocument({ data: bytes.slice() }).promise; }
        catch (e) { throw new Error(/password/i.test(String((e as Error).name + (e as Error).message)) ? "encrypted" : "damaged"); }
        if (doc.numPages > LIMITS.pdfStrongPages) throw new Error(`pages:${doc.numPages}`);
        const out = await PDFDocument.create(); const { scale, q } = STR[level];
        for (let i = 1; i <= doc.numPages; i++) {
          if (cancelled.current) throw new Error("cancel");
          const page = await doc.getPage(i);
          const v1 = page.getViewport({ scale: 1 });
          const k = Math.min(scale, Math.sqrt(16e6 / (v1.width * v1.height))); // keep each page canvas under 16 megapixels
          const vp = page.getViewport({ scale: k });
          const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
          const ctx = c.getContext("2d"); if (!ctx) throw new Error("canvas");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const b = await toBlob(c, q); if (!b) throw new Error("canvas");
          const img = await out.embedJpg(new Uint8Array(await b.arrayBuffer()));
          out.addPage([v1.width, v1.height]).drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
          page.cleanup(); c.width = c.height = 0; setPct(Math.round((i / doc.numPages) * 95));
          await new Promise((r) => setTimeout(r)); // let the page breathe
        }
        await doc.destroy();
        result = await out.save();
      } else {
        let doc: Awaited<ReturnType<typeof PDFDocument.load>>;
        try { doc = await PDFDocument.load(bytes); }
        catch (e) { throw new Error(/encrypt/i.test(String(e)) ? "encrypted" : "damaged"); }
        let changed = 0, seen = 0;
        if (mode === "balanced") {
          const { q, side } = BAL[level];
          const entries = Array.from(doc.context.enumerateIndirectObjects());
          const N = (n: string) => PDFName.of(n);
          for (let n = 0; n < entries.length; n++) {
            if (cancelled.current) throw new Error("cancel");
            const [ref, o] = entries[n];
            if (!(o instanceof PDFRawStream)) continue;
            const d = o.dict; const cs = d.get(N("ColorSpace"));
            // Only plain JPEG images in RGB or gray are touched; anything unusual is left exactly as it was.
            if (d.get(N("Subtype")) !== N("Image") || d.get(N("Filter")) !== N("DCTDecode")) continue;
            if (cs !== N("DeviceRGB") && cs !== N("DeviceGray")) continue;
            if (d.has(N("Decode")) || d.has(N("ImageMask")) || d.has(N("DecodeParms")) || o.contents.length < 20 * 1024) continue;
            seen++;
            try {
              const bmp = await createImageBitmap(new Blob([o.contents as BlobPart], { type: "image/jpeg" }), { imageOrientation: "none" });
              const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
              const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
              const c = document.createElement("canvas"); c.width = w; c.height = h;
              const ctx = c.getContext("2d"); if (!ctx) { bmp.close(); continue; }
              ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
              const b = await toBlob(c, q);
              if (b && b.size < o.contents.length * 0.9) {
                const nd = PDFDict.withContext(doc.context);
                for (const [key, val] of d.entries()) nd.set(key, val);
                nd.set(N("Width"), PDFNumber.of(w)); nd.set(N("Height"), PDFNumber.of(h)); nd.set(N("ColorSpace"), N("DeviceRGB"));
                doc.context.assign(ref, PDFRawStream.of(nd, new Uint8Array(await b.arrayBuffer()))); changed++;
              }
            } catch { /* leave this image untouched */ }
            setPct(Math.round((n / entries.length) * 90));
          }
        }
        result = await doc.save({ useObjectStreams: true });
        if (mode === "balanced") setInfo(seen ? `Optimized ${changed} of ${seen} embedded photos. Text, vectors and layout are unchanged.` : "No large embedded photos were found, so only the safe structure optimization was applied.");
      }
      setPct(100);
      if (result.length >= file.size) setNotice(mode === "strong" ? "The result is not smaller than the original, so it was not kept. Try a higher compression level." : "This PDF is already well optimized, and the result was not smaller. Try Balanced or Strong mode for a bigger reduction.");
      else {
        const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
        setOut({ url: urls.make(blob), name: `${baseName(file.name)}-compressed.pdf`, size: blob.size });
      }
    } catch (e) {
      const m = (e as Error).message || "";
      if (m === "cancel") setNotice("Cancelled.");
      else if (m === "encrypted") setError("This PDF is password-protected. Remove the password first, then try again.");
      else if (m === "damaged") setError("This PDF could not be read. The file may be damaged.");
      else if (m.startsWith("pages:")) setError(`Strong mode supports up to ${LIMITS.pdfStrongPages} pages (this PDF has ${m.slice(6)}). Use Safe or Balanced mode instead.`);
      else setError("Compression failed. The PDF may be damaged or too big for this device's memory. Try Safe mode.");
    } finally { setBusy(false); }
  }

  return (<div className="result">
    <Dropzone accept="application/pdf,.pdf" disabled={busy} title="Drag & drop a PDF here" hint={`or tap to choose · PDF up to ${fmtSize(LIMITS.pdf)}`} label="Choose a PDF or drop it here" onFiles={pick} />
    {file && <p className="cz-mut">{file.name} · {fmtSize(file.size)}</p>}
    <div className="card"><h3>Mode</h3>
      <div className="cz-seg" role="radiogroup" aria-label="PDF mode">
        <label><input type="radio" name="mode" checked={mode === "safe"} onChange={() => setMode("safe")} disabled={busy} />Safe<small>keeps everything</small></label>
        <label><input type="radio" name="mode" checked={mode === "balanced"} onChange={() => setMode("balanced")} disabled={busy} />Balanced<small>smaller photos</small></label>
        <label><input type="radio" name="mode" checked={mode === "strong"} onChange={() => setMode("strong")} disabled={busy} />Strong<small>pages become images</small></label></div>
      <p className="cz-mut">{mode === "safe" ? "Rebuilds the file more efficiently without changing any content. Often saves only a little, and nothing if the PDF is already optimized." : mode === "balanced" ? "Re-compresses large embedded photos and keeps text selectable and the layout intact." : "Turns every page into an image for the smallest file."}</p>
      {mode !== "safe" && <div className="cz-seg" role="radiogroup" aria-label="Compression level">{(["low", "medium", "high"] as const).map((l) => (
        <label key={l}><input type="radio" name="lvl" checked={level === l} onChange={() => setLevel(l)} disabled={busy} />{l === "low" ? "Low" : l === "medium" ? "Medium" : "High"}<small>{l === "low" ? "best quality" : l === "medium" ? "balanced" : "smallest"}</small></label>))}</div>}
      {mode === "strong" && <p className="warn" style={{ marginTop: 12 }}>Strong mode turns each page into an image. Text will no longer be selectable or searchable, and links, bookmarks and form fields are lost. Your original file is kept.</p>}
    </div>
    <div className="cz-row"><button className="btn" onClick={run} disabled={!file || busy}>{busy ? "Compressing…" : "Compress PDF"}</button>{busy && <button className="btn alt" onClick={() => { cancelled.current = true; }}>Cancel</button>}</div>
    {busy && <Progress pct={pct} label="Compressing PDF" />}
    {error && <p className="warn" role="alert">{error}</p>}
    {notice && <p className="cz-note" role="status">{notice}</p>}
    {out && file && <div className="card"><h3>Done</h3><Compare orig={file.size} out={out.size} />{info && <p className="cz-mut">{info}</p>}
      <p style={{ margin: "12px 0 0" }}><a className="btn" href={out.url} download={out.name}>⬇ Download compressed PDF</a></p></div>}
    {(src || out) && <div className="cz-pair">
      {src && <figure><iframe src={src} title="Original PDF preview" /><figcaption>Original · <a href={src} target="_blank" rel="noopener noreferrer">open in new tab</a></figcaption></figure>}
      {out && <figure><iframe src={out.url} title="Compressed PDF preview" /><figcaption>Compressed · <a href={out.url} target="_blank" rel="noopener noreferrer">open in new tab</a></figcaption></figure>}</div>}
    <p className="cz-mut">Your PDF is compressed in your browser and is never uploaded to our servers. Your original file is not changed. Previews may not show on some phones; use “open in new tab”.</p>
  </div>);
}

// Balanced: JPEG quality + longest image side. Strong: render scale (1 = 72 dpi) + JPEG quality.
const BAL = { low: { q: 0.8, side: 2400 }, medium: { q: 0.65, side: 1600 }, high: { q: 0.5, side: 1200 } } as const;
const STR = { low: { scale: 1.5, q: 0.8 }, medium: { scale: 1.2, q: 0.65 }, high: { scale: 1, q: 0.5 } } as const;
type PdfJs = { GlobalWorkerOptions: { workerSrc: string }; getDocument: (o: { data: Uint8Array }) => { promise: Promise<PdfDoc> } };
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage>; destroy: () => Promise<void> };
type PdfPage = { getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> }; cleanup: () => void };

let pdfjs: Promise<PdfJs> | null = null;
// pdf.js is copied to /public/pdfjs at install time (scripts/copy-compressor-assets.mjs) and loaded only when Strong mode is used.
function loadPdfJs(): Promise<PdfJs> {
  if (pdfjs) return pdfjs;
  pdfjs = new Promise((res, rej) => {
    const w = window as unknown as { pdfjsLib?: PdfJs };
    const ready = () => { w.pdfjsLib!.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.js"; res(w.pdfjsLib!); };
    if (w.pdfjsLib) return ready();
    const s = document.createElement("script"); s.src = "/pdfjs/pdf.min.js"; s.onload = ready; s.onerror = () => { pdfjs = null; rej(new Error("pdfjs")); };
    document.head.appendChild(s);
  });
  return pdfjs;
}
const toBlob = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));

export default function PdfCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [mode, setMode] = useState<Mode>("safe");
  const [level, setLevel] = useState<Level>("medium");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [out, setOut] = useState<{ url: string; name: string; size: number } | null>(null);
  const [info, setInfo] = useState("");
  const cancelled = useRef(false);
  const urls = useObjectUrls();
  useEffect(() => () => { cancelled.current = true; }, []);

  async function pick(files: File[]) {
    urls.revokeAll(); setOut(null); setError(""); setNotice(""); setInfo(""); setPct(0); setFile(null); setSrc("");
    const f = files[0];
    if (!f) return;
    if (extOf(f.name) !== "pdf" && f.type !== "application/pdf") { setError("Choose a PDF file."); return; }
    if (f.size === 0) { setError("This file is empty."); return; }
    if (f.size > LIMITS.pdf) { setError(`This PDF is too large (${fmtSize(f.size)}). The limit is ${fmtSize(LIMITS.pdf)}.`); return; }
    if (sniff(await head(f)) !== "pdf") { setError("This does not look like a valid PDF. The file may be damaged or renamed."); return; }
    setFile(f); setSrc(urls.make(f));
  }

  async function run() {
    if (!file) return;
    setBusy(true); setError(""); setNotice(""); setInfo(""); setPct(0); setOut(null); cancelled.current = false;
    const gate = await allowStart("pdf-compressor");
    if (!gate.ok) { setBusy(false); setError(gate.error); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { PDFDocument, PDFName, PDFNumber, PDFDict, PDFRawStream } = await import("pdf-lib");
      let result: Uint8Array;
      if (mode === "strong") {
        const lib = await loadPdfJs();
        let doc: PdfDoc;
        try { doc = await lib.getDocument({ data: bytes.slice() }).promise; }
        catch (e) { throw new Error(/password/i.test(String((e as Error).name + (e as Error).message)) ? "encrypted" : "damaged"); }
        if (doc.numPages > LIMITS.pdfStrongPages) throw new Error(`pages:${doc.numPages}`);
        const out = await PDFDocument.create(); const { scale, q } = STR[level];
        for (let i = 1; i <= doc.numPages; i++) {
          if (cancelled.current) throw new Error("cancel");
          const page = await doc.getPage(i);
          const v1 = page.getViewport({ scale: 1 });
          const k = Math.min(scale, Math.sqrt(16e6 / (v1.width * v1.height))); // keep each page canvas under 16 megapixels
          const vp = page.getViewport({ scale: k });
          const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
          const ctx = c.getContext("2d"); if (!ctx) throw new Error("canvas");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const b = await toBlob(c, q); if (!b) throw new Error("canvas");
          const img = await out.embedJpg(new Uint8Array(await b.arrayBuffer()));
          out.addPage([v1.width, v1.height]).drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
          page.cleanup(); c.width = c.height = 0; setPct(Math.round((i / doc.numPages) * 95));
          await new Promise((r) => setTimeout(r)); // let the page breathe
        }
        await doc.destroy();
        result = await out.save();
      } else {
        let doc: Awaited<ReturnType<typeof PDFDocument.load>>;
        try { doc = await PDFDocument.load(bytes); }
        catch (e) { throw new Error(/encrypt/i.test(String(e)) ? "encrypted" : "damaged"); }
        let changed = 0, seen = 0;
        if (mode === "balanced") {
          const { q, side } = BAL[level];
          const entries = Array.from(doc.context.enumerateIndirectObjects());
          const N = (n: string) => PDFName.of(n);
          for (let n = 0; n < entries.length; n++) {
            if (cancelled.current) throw new Error("cancel");
            const [ref, o] = entries[n];
            if (!(o instanceof PDFRawStream)) continue;
            const d = o.dict; const cs = d.get(N("ColorSpace"));
            // Only plain JPEG images in RGB or gray are touched; anything unusual is left exactly as it was.
            if (d.get(N("Subtype")) !== N("Image") || d.get(N("Filter")) !== N("DCTDecode")) continue;
            if (cs !== N("DeviceRGB") && cs !== N("DeviceGray")) continue;
            if (d.has(N("Decode")) || d.has(N("ImageMask")) || d.has(N("DecodeParms")) || o.contents.length < 20 * 1024) continue;
            seen++;
            try {
              const bmp = await createImageBitmap(new Blob([o.contents as BlobPart], { type: "image/jpeg" }), { imageOrientation: "none" });
              const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
              const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
              const c = document.createElement("canvas"); c.width = w; c.height = h;
              const ctx = c.getContext("2d"); if (!ctx) { bmp.close(); continue; }
              ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
              const b = await toBlob(c, q);
              if (b && b.size < o.contents.length * 0.9) {
                const nd = PDFDict.withContext(doc.context);
                for (const [key, val] of d.entries()) nd.set(key, val);
                nd.set(N("Width"), PDFNumber.of(w)); nd.set(N("Height"), PDFNumber.of(h)); nd.set(N("ColorSpace"), N("DeviceRGB"));
                doc.context.assign(ref, PDFRawStream.of(nd, new Uint8Array(await b.arrayBuffer()))); changed++;
              }
            } catch { /* leave this image untouched */ }
            setPct(Math.round((n / entries.length) * 90));
          }
        }
        result = await doc.save({ useObjectStreams: true });
        if (mode === "balanced") setInfo(seen ? `Optimized ${changed} of ${seen} embedded photos. Text, vectors and layout are unchanged.` : "No large embedded photos were found, so only the safe structure optimization was applied.");
      }
      setPct(100);
      if (result.length >= file.size) setNotice(mode === "strong" ? "The result is not smaller than the original, so it was not kept. Try a higher compression level." : "This PDF is already well optimized, and the result was not smaller. Try Balanced or Strong mode for a bigger reduction.");
      else {
        const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
        setOut({ url: urls.make(blob), name: `${baseName(file.name)}-compressed.pdf`, size: blob.size });
      }
    } catch (e) {
      const m = (e as Error).message || "";
      if (m === "cancel") setNotice("Cancelled.");
      else if (m === "encrypted") setError("This PDF is password-protected. Remove the password first, then try again.");
      else if (m === "damaged") setError("This PDF could not be read. The file may be damaged.");
      else if (m.startsWith("pages:")) setError(`Strong mode supports up to ${LIMITS.pdfStrongPages} pages (this PDF has ${m.slice(6)}). Use Safe or Balanced mode instead.`);
      else setError("Compression failed. The PDF may be damaged or too big for this device's memory. Try Safe mode.");
    } finally { setBusy(false); }
  }

  return (<div className="result">
    <Dropzone accept="application/pdf,.pdf" disabled={busy} title="Drag & drop a PDF here" hint={`or tap to choose · PDF up to ${fmtSize(LIMITS.pdf)}`} label="Choose a PDF or drop it here" onFiles={pick} />
    {file && <p className="cz-mut">{file.name} · {fmtSize(file.size)}</p>}
    <div className="card"><h3>Mode</h3>
      <div className="cz-seg" role="radiogroup" aria-label="PDF mode">
        <label><input type="radio" name="mode" checked={mode === "safe"} onChange={() => setMode("safe")} disabled={busy} />Safe<small>keeps everything</small></label>
        <label><input type="radio" name="mode" checked={mode === "balanced"} onChange={() => setMode("balanced")} disabled={busy} />Balanced<small>smaller photos</small></label>
        <label><input type="radio" name="mode" checked={mode === "strong"} onChange={() => setMode("strong")} disabled={busy} />Strong<small>pages become images</small></label></div>
      <p className="cz-mut">{mode === "safe" ? "Rebuilds the file more efficiently without changing any content. Often saves only a little, and nothing if the PDF is already optimized." : mode === "balanced" ? "Re-compresses large embedded photos and keeps text selectable and the layout intact." : "Turns every page into an image for the smallest file."}</p>
      {mode !== "safe" && <div className="cz-seg" role="radiogroup" aria-label="Compression level">{(["low", "medium", "high"] as const).map((l) => (
        <label key={l}><input type="radio" name="lvl" checked={level === l} onChange={() => setLevel(l)} disabled={busy} />{l === "low" ? "Low" : l === "medium" ? "Medium" : "High"}<small>{l === "low" ? "best quality" : l === "medium" ? "balanced" : "smallest"}</small></label>))}</div>}
      {mode === "strong" && <p className="warn" style={{ marginTop: 12 }}>Strong mode turns each page into an image. Text will no longer be selectable or searchable, and links, bookmarks and form fields are lost. Your original file is kept.</p>}
    </div>
    <div className="cz-row"><button className="btn" onClick={run} disabled={!file || busy}>{busy ? "Compressing…" : "Compress PDF"}</button>{busy && <button className="btn alt" onClick={() => { cancelled.current = true; }}>Cancel</button>}</div>
    {busy && <Progress pct={pct} label="Compressing PDF" />}
    {error && <p className="warn" role="alert">{error}</p>}
    {notice && <p className="cz-note" role="status">{notice}</p>}
    {out && file && <div className="card"><h3>Done</h3><Compare orig={file.size} out={out.size} />{info && <p className="cz-mut">{info}</p>}
      <p style={{ margin: "12px 0 0" }}><a className="btn" href={out.url} download={out.name}>⬇ Download compressed PDF</a></p></div>}
    {(src || out) && <div className="cz-pair">
      {src && <figure><iframe src={src} title="Original PDF preview" /><figcaption>Original · <a href={src} target="_blank" rel="noopener noreferrer">open in new tab</a></figcaption></figure>}
      {out && <figure><iframe src={out.url} title="Compressed PDF preview" /><figcaption>Compressed · <a href={out.url} target="_blank" rel="noopener noreferrer">open in new tab</a></figcaption></figure>}</div>}
    <p className="cz-mut">Your PDF is compressed in your browser and is never uploaded to our servers. Your original file is not changed. Previews may not show on some phones; use “open in new tab”.</p>
  </div>);
}
