"use client";
// Runs the server-side Instagram embed test on Vercel, then checks in THIS browser that the returned CDN link
// downloads directly (CORS + Range + full file + MP4 signature) and plays in a <video> element.
import { useState } from "react";

type Attempt = Record<string, unknown> & { code: string; videoUrl?: string };
type Report = { vercelEnv: string; region: string; at: string; durationMs: number; rssMB: number; summary: Record<string, number>; attempts: Attempt[] };

async function browserCheck(url: string) {
  const r: Record<string, unknown> = {};
  try {
    const p = await fetch(url, { headers: { Range: "bytes=0-1023" }, cache: "no-store" });
    r.rangeStatus = p.status; r.contentRange = p.headers.get("content-range"); await p.arrayBuffer();
  } catch (e) { r.rangeError = e instanceof Error ? e.message : "blocked (CORS?)"; return r; }
  const t = Date.now();
  try {
    const f = await fetch(url, { cache: "no-store" });
    const b = new Uint8Array(await f.arrayBuffer());
    r.fullStatus = f.status; r.contentType = f.headers.get("content-type"); r.bytes = b.length; r.downloadMs = Date.now() - t;
    r.mp4 = String.fromCharCode(...b.slice(4, 8)) === "ftyp";
  } catch (e) { r.fullError = e instanceof Error ? e.message : "error"; }
  r.playback = await new Promise<string>((done) => {
    const v = document.createElement("video"); v.muted = true; v.src = url; v.style.width = "120px"; document.getElementById("vids")?.append(v);
    const stop = setTimeout(() => done(`timeout t=${v.currentTime.toFixed(1)}`), 15000);
    v.play().then(() => setTimeout(() => { clearTimeout(stop); done(`played ${v.currentTime.toFixed(1)}s of ${v.duration.toFixed(1)}s ${v.videoWidth}x${v.videoHeight}`); }, 3000))
      .catch((e) => { clearTimeout(stop); done(`play error: ${e.message}`); });
  });
  return r;
}

export default function DiagClient() {
  const [rounds, setRounds] = useState(1);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState("");
  async function run() {
    setBusy(true); setLog("Running on Vercel… (about 10–40 s)");
    try {
      const res = await fetch(`/api/diag/instagram?rounds=${rounds}`, { cache: "no-store" });
      const rep: Report = await res.json();
      const browser: Record<string, unknown>[] = [];
      const seen = new Set<string>();
      for (const a of rep.attempts) {
        if (!a.videoUrl || seen.has(a.code)) continue;
        seen.add(a.code);
        browser.push({ code: a.code, ...(await browserCheck(a.videoUrl)) });
      }
      const slim = { ...rep, attempts: rep.attempts.map(({ videoUrl, ...rest }) => ({ ...rest, videoUrl: videoUrl ? "(present)" : undefined })), browserChecks: browser, userAgent: navigator.userAgent };
      setLog(JSON.stringify(slim, null, 2));
    } catch (e) { setLog("Error: " + (e instanceof Error ? e.message : String(e))); }
    setBusy(false);
  }
  return (
    <div>
      <h1 style={{ fontSize: 22 }}>Instagram embed test (preview only)</h1>
      <p style={{ fontSize: 14 }}>Fetches Instagram&apos;s public embed page for 5 public Reels from Vercel (logged out, no cookies), then downloads and plays each returned video directly in this browser. Nothing is relayed through Vercel.</p>
      <p><label>Rounds <select value={rounds} onChange={(e) => setRounds(Number(e.target.value))}><option value={1}>1 (5 requests)</option><option value={2}>2 (10)</option><option value={3}>3 (15)</option></select></label>{" "}
        <button className="btn" onClick={run} disabled={busy}>{busy ? "Running…" : "Run test"}</button></p>
      <div id="vids" style={{ display: "flex", gap: 8, flexWrap: "wrap" }} />
      <textarea readOnly value={log} style={{ width: "100%", height: 420, fontFamily: "monospace", fontSize: 12, marginTop: 12 }} />
    </div>
  );
}
