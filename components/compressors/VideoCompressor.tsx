"use client";
import { useEffect, useRef, useState } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import { LIMITS, MB, VIDEO_EXT, VIDEO_GOALS, baseName, extOf, fmtSize, type GoalId } from "@/lib/compressors/limits";

const AUDIO_KBPS = 96;
const MIN_VIDEO_KBPS = 100; // below this the picture is not watchable
const CRF = { low: 32, medium: 28, high: 24 } as const;
// Encoder speed. FFmpeg runs on one thread in the browser, so "fast" is the default: about 2x quicker than "best".
const PRESET = { fast: "ultrafast", balanced: "superfast", best: "veryfast" } as const;
type Speed = keyof typeof PRESET;
type Out = { url: string; name: string; size: number };
// Length of the video as the browser reads it (0 if it cannot). Lets FFmpeg skip its separate "probe" run.
function elementDuration(file: File): Promise<number> {
  return new Promise((res) => {
    const v = document.createElement("video"); const u = URL.createObjectURL(file); v.preload = "metadata"; v.muted = true;
    const done = (d: number) => { clearTimeout(t); URL.revokeObjectURL(u); v.removeAttribute("src"); v.load(); res(d); };
    const t = setTimeout(() => done(0), 8000);
    v.onloadedmetadata = () => done(isFinite(v.duration) && v.videoWidth > 0 ? v.duration : 0);
    v.onerror = () => done(0);
    v.src = u;
  });
}


export default function VideoCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [noPreview, setNoPreview] = useState(false);
  const [goal, setGoal] = useState<GoalId>("whatsapp");
  const [customMB, setCustomMB] = useState(25);
  const [quality, setQuality] = useState<keyof typeof CRF>("medium");
  const [height, setHeight] = useState(0);
  const [pct, setPct] = useState(0);
  const [speed, setSpeed] = useState<Speed>("fast");
  const [eta, setEta] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [out, setOut] = useState<Out | null>(null);
  const ff = useRef<FFmpeg | null>(null);
  const cancelled = useRef(false);
  const urls = useObjectUrls();
  useEffect(() => () => { try { ff.current?.terminate(); } catch {} }, []);

  function pick(files: File[]) {
    urls.revokeAll(); setOut(null); setError(""); setNotice(""); setPct(0); setFile(null); setSrc(""); setNoPreview(false);
    const f = files[0];
    if (!f) return;
    const ext = extOf(f.name);
    if (!(f.type.startsWith("video/") || VIDEO_EXT.includes(ext))) { setError("Choose a video file (MP4, MOV, WebM, MKV, AVI…)."); return; }
    if (f.size === 0) { setError("This file is empty."); return; }
    if (f.size > LIMITS.video) { setError(`This video is too large (${fmtSize(f.size)}). The limit is ${fmtSize(LIMITS.video)}, because it is processed in your browser's memory.`); return; }
    setFile(f); setSrc(urls.make(f));
  }

  async function run() {
    if (!file) return;
    const g0 = VIDEO_GOALS.find((x) => x.id === goal)!;
    const targetMB = goal === "custom" ? customMB : g0.targetMB;
    const targetMode = goal !== "manual";
    if (goal === "custom" && !(customMB >= 1)) { setError("Enter a target size of at least 1 MB."); return; }
    const fits = targetMode && file.size <= targetMB * MB; // already small enough: still compress, at normal quality
    setBusy(true); setError(""); setNotice(""); setPct(0); setEta(""); setOut(null); cancelled.current = false;
    const gate = await allowStart("video-compressor");
    if (!gate.ok) { setBusy(false); setError(gate.error); return; }
    const inName = `input.${extOf(file.name).replace(/[^a-z0-9]/g, "").slice(0, 5) || "mp4"}`;
    const maxH0 = goal === "custom" || goal === "manual" ? height : g0.maxHeight;
    let stage = "start", last = "", vcodec = "", decodeFail = false, info = `${fmtSize(file.size)}`;
    const seconds0 = await elementDuration(file); // read the length with the browser, so FFmpeg needs only one run
    if (seconds0) info += `, ${Math.round(seconds0)}s`;

    // One full FFmpeg run. "lean" uses the lowest-memory settings and is only used as an automatic second try.
    const attempt = async (lean: boolean): Promise<Blob> => {
      let f: FFmpeg | null = null;
      try {
        const [{ FFmpeg }, { fetchFile }] = await Promise.all([import("@ffmpeg/ffmpeg"), import("@ffmpeg/util")]);
        stage = "load"; f = new FFmpeg(); ff.current = f; f.on("log", ({ message }) => {
          last = message;
          const c = /Video:\s*([a-z0-9_]+)/i.exec(message); if (c && !vcodec) vcodec = c[1].toLowerCase();
          if (/Failed to get pixel format|Error while decoding stream #0:0|Decoder \(codec .*\) not found|Unsupported codec/i.test(message)) decodeFail = true;
        });
        await f.load({ coreURL: "/ffmpeg/ffmpeg-core.js", wasmURL: "/ffmpeg/ffmpeg-core.wasm" });
        // Mount the file instead of copying it into FFmpeg's memory, so big videos do not exhaust it.
        stage = "read"; let inPath = inName;
        try {
          await f.createDir("/in");
          if (!(await f.mount("WORKERFS" as never, { files: [new File([file], inName)] }, "/in"))) throw new Error("mount");
          inPath = `/in/${inName}`;
        } catch { inPath = inName; await f.writeFile(inName, await fetchFile(file)); }
        let seconds = seconds0;
        if (!seconds && targetMode && !fits) { // the browser could not read the length: ask FFmpeg
          stage = "probe"; let log = ""; let probing = true;
          f.on("log", ({ message }) => { if (probing) log += message + "\n"; });
          await f.exec(["-i", inPath]); probing = false;
          if (!/Video:/.test(log)) throw new Error("novideo");
          const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log);
          seconds = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0;
          const dim = /Video:.*?,\s*(\d{2,5})x(\d{2,5})/.exec(log); if (dim) info += `, ${dim[1]}x${dim[2]}`;
        }
        const maxH = lean ? Math.min(maxH0 || 480, 480) : maxH0;
        const vf = maxH > 0 ? `scale=-2:'min(ih,${maxH})'` : "scale=trunc(iw/2)*2:trunc(ih/2)*2";
        let rate: string[];
        if (targetMode && !fits) {
          if (!seconds) throw new Error("noduration");
          const kbps = Math.min(6000, Math.floor((targetMB * MB * 0.9 * 8) / seconds / 1000) - AUDIO_KBPS);
          if (kbps < MIN_VIDEO_KBPS) throw new Error(`long:${Math.round(seconds / 60)}`);
          rate = ["-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 1.4)}k`, "-bufsize", `${kbps * 2}k`];
        } else rate = ["-crf", String(fits ? CRF.medium : CRF[quality])];
        const t0 = Date.now();
        f.on("progress", ({ progress }) => {
          setPct(Math.max(0, Math.min(99, Math.round(progress * 100))));
          if (progress > 0.03 && progress < 1) { const rem = ((Date.now() - t0) * (1 - progress)) / progress / 1000; setEta(rem > 90 ? `about ${Math.ceil(rem / 60)} min left` : `about ${Math.max(5, Math.ceil(rem / 5) * 5)} s left`); }
        });
        stage = lean ? "encode (low-memory)" : "encode";
        const speedArgs = lean ? ["-preset", "ultrafast", "-x264-params", "rc-lookahead=0:bframes=0:ref=1:sync-lookahead=0", "-threads", "1"] : ["-preset", PRESET[speed]];
        const code = await f.exec(["-i", inPath, "-map", "0:v:0", "-map", "0:a:0?", "-vf", vf, "-fpsmax", "30", "-c:v", "libx264", ...speedArgs, ...rate, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", `${AUDIO_KBPS}k`, "-sn", ...(lean ? [] : ["-movflags", "+faststart"]), "out.mp4"]);
        if (code !== 0) throw new Error("exec");
        const data = (await f.readFile("out.mp4")) as Uint8Array;
        return new Blob([data as unknown as BlobPart], { type: "video/mp4" });
      } finally {
        try { await f?.deleteFile("out.mp4"); } catch {}
        try { f?.terminate(); } catch {}
        ff.current = null;
      }
    };

    try {
      let blob: Blob; let leanUsed = false;
      try { blob = await attempt(false); }
      catch (e) {
        if (!cancelled.current && !decodeFail && /abort|memory/i.test(((e as Error).message || "") + last)) { setNotice("The first try ran out of memory. Trying again with low-memory settings (slower, 480p at most)…"); setPct(0); leanUsed = true; blob = await attempt(true); }
        else throw e;
      }
      setPct(100);
      if (blob.size >= file.size) setNotice("The compressed video is not smaller than the original at these settings. Try Low quality, a smaller size or a lower resolution.");
      else {
        setOut({ url: urls.make(blob), name: `${baseName(file.name)}-compressed.mp4`, size: blob.size });
        if (leanUsed) setNotice("Done with low-memory settings: the video was reduced to 480p or lower to fit in this device's memory.");
        else if (fits) setNotice(`This video was already under ${targetMB} MB, so it was compressed at normal quality instead of to a target size.`);
        else if (targetMode && blob.size > targetMB * MB) setNotice(`The result is ${fmtSize(blob.size)}, a little above ${targetMB} MB. Choose a smaller target or lower resolution and try again.`);
        else setNotice("");
      }
    } catch (e) {
      const m = (e as Error).message || "";
      const tail = ` [${info}${stage ? `; step: ${stage}` : ""}${last ? `; ${last.slice(0, 100)}` : ""}]`;
      if (cancelled.current) setNotice("Cancelled.");
      else if (decodeFail) setError(`This video uses the ${vcodec ? vcodec.toUpperCase() : "an unsupported"} video format, which this tool cannot read in the browser.${vcodec === "av1" ? " AV1 is common in YouTube downloads and some screen recordings. Download or export the video as MP4 (H.264) instead, then compress it here." : " Convert it to MP4 (H.264) first, then compress it here."}`);
      else if (m === "novideo") setError("No video track was found in this file.");
      else if (m === "noduration") setError("The length of this video could not be read. Try Manual quality instead.");
      else if (m.startsWith("long:")) setError(`This video is about ${m.slice(5)} min long, too long to reach ${targetMB} MB without very poor quality. Choose a bigger size, or trim the video first.`);
      else if (/abort|memory/i.test(m + last)) setError("This device ran out of memory, even with low-memory settings. Try a shorter or smaller video, close other tabs, or use a computer instead of a phone." + tail);
      else setError("Compression failed. The file may be damaged, in an unsupported format, or too big for this device's memory." + tail);
    } finally { setBusy(false); }
  }
  function cancel() { cancelled.current = true; try { ff.current?.terminate(); } catch {} }

  const goalInfo = VIDEO_GOALS.find((x) => x.id === goal)!;
  return (<div className="result">
    <Dropzone accept="video/*,.mkv" disabled={busy} title="Drag & drop a video here" hint={`or tap to choose · MP4, MOV, WebM, MKV · up to ${fmtSize(LIMITS.video)}`} label="Choose a video or drop it here" onFiles={pick} />
    {file && <p className="cz-mut">{file.name} · {fmtSize(file.size)}</p>}
    <div className="card"><h3>What do you need the video for?</h3>
      <div className="cz-seg" role="radiogroup" aria-label="Goal">{VIDEO_GOALS.map((x) => (
        <label key={x.id}><input type="radio" name="goal" checked={goal === x.id} onChange={() => setGoal(x.id)} disabled={busy} />{x.label}<small>{x.sub}</small></label>))}</div>
      {goal === "custom" && <p style={{ margin: "12px 0 0" }}><label className="cz-chk">Target size <input className="cz-num" type="number" min={1} max={2000} value={customMB} onChange={(e) => setCustomMB(+e.target.value)} disabled={busy} aria-label="Target size in MB" /> MB</label></p>}
      {goal === "manual" && <div className="cz-seg" role="radiogroup" aria-label="Quality" style={{ marginTop: 12 }}>{(["low", "medium", "high"] as const).map((q) => (
        <label key={q}><input type="radio" name="q" checked={quality === q} onChange={() => setQuality(q)} disabled={busy} />{q === "low" ? "Low (smallest)" : q === "medium" ? "Medium" : "High (best picture)"}</label>))}</div>}
      <p className="cz-mut">{goalInfo.targetMB || goal === "custom" ? "The size is estimated from the video's length, so the result lands close to the target but not exactly on it. Very long videos may need lower quality, and we tell you before starting. Platform limits can change." : "Compresses at a fixed quality. The size depends on the video."}</p></div>
    <div className="card"><h3>Speed</h3>
      <div className="cz-seg" role="radiogroup" aria-label="Speed">
        <label><input type="radio" name="speed" checked={speed === "fast"} onChange={() => setSpeed("fast")} disabled={busy} />Fast<small>quickest</small></label>
        <label><input type="radio" name="speed" checked={speed === "balanced"} onChange={() => setSpeed("balanced")} disabled={busy} />Balanced<small>about 1.5x slower</small></label>
        <label><input type="radio" name="speed" checked={speed === "best"} onChange={() => setSpeed("best")} disabled={busy} />Best quality<small>about 2x slower</small></label></div>
      <p className="cz-mut">Compression runs on your device, so long or high-resolution videos take time: expect several minutes for a few minutes of video. Fast makes slightly larger or softer results. Videos above 30 fps are reduced to 30 fps.</p></div>
    {(goal === "custom" || goal === "manual") && <div className="card"><h3>Resolution</h3>
      <select className="cz-sel" value={height} onChange={(e) => setHeight(+e.target.value)} disabled={busy} aria-label="Resolution"><option value={0}>Keep original</option><option value={1080}>1080p</option><option value={720}>720p</option><option value={480}>480p</option><option value={360}>360p</option></select></div>}
    <div className="cz-row"><button className="btn" onClick={run} disabled={!file || busy}>{busy ? "Compressing…" : "Compress video"}</button>{busy && <button className="btn alt" onClick={cancel}>Cancel</button>}</div>
    {busy && <Progress pct={pct} label={`Compressing${eta ? ` (${eta})` : ""}. Keep this tab open`} />}
    {error && <p className="warn" role="alert">{error}</p>}
    {notice && <p className="cz-note" role="status">{notice}</p>}
    {(src || out) && <div className="cz-pair">
      {src && <figure><video src={src} controls preload="metadata" onError={() => setNoPreview(true)} />{noPreview && <figcaption>Preview is not available for this format in your browser. Compression still works.</figcaption>}<figcaption>Original</figcaption></figure>}
      {out && <figure><video src={out.url} controls preload="metadata" /><figcaption>Compressed</figcaption></figure>}</div>}
    {out && file && <div className="card"><h3>Done</h3><Compare orig={file.size} out={out.size} extra={goalInfo.targetMB && out.size <= goalInfo.targetMB * MB ? `fits ${goalInfo.label}` : undefined} />
      <p style={{ margin: "12px 0 0" }}><a className="btn" href={out.url} download={out.name}>⬇ Download compressed video</a></p>
      <p className="cz-mut">Saved as MP4 (H.264 + AAC), which works in WhatsApp, email and almost every player.</p></div>}
    <p className="cz-mut">Your video is compressed in your browser and is never uploaded to our servers. Your original file is not changed. Large videos can take several minutes on a phone.</p>
  </div>);
}
