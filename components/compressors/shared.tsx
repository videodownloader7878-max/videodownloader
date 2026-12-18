"use client";
import { useEffect, useRef, useState } from "react";
import { UNAVAILABLE_EVENT } from "@/lib/toolMessages";
import { fmtSize, savedPct } from "@/lib/compressors/limits";

// Server-side gate + anonymous usage count, called once when the visitor presses the main button.
// A disabled tool answers 503; the page then swaps the tool for the standard "temporarily unavailable" notice.
export async function allowStart(slug: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const g = await fetch("/api/tools/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) });
    if (g.ok) return { ok: true };
    const j = await g.json().catch(() => ({}));
    if (g.status === 503 && j.unavailable) { window.dispatchEvent(new CustomEvent(UNAVAILABLE_EVENT, { detail: { slug, message: j.message ?? null } })); return { ok: false, error: "" }; }
    return { ok: false, error: j.error ?? "Something went wrong. Try again." };
  } catch { return { ok: false, error: "Network error. Check your connection and try again." }; }
}

// Keeps track of blob: URLs so previews and downloads never leak memory.
export function useObjectUrls() {
  const list = useRef<string[]>([]);
  const make = (b: Blob) => { const u = URL.createObjectURL(b); list.current.push(u); return u; };
  const revokeAll = () => { list.current.forEach((u) => URL.revokeObjectURL(u)); list.current = []; };
  useEffect(() => () => { list.current.forEach((u) => URL.revokeObjectURL(u)); list.current = []; }, []);
  return { make, revokeAll };
}

export function Dropzone({ accept, multiple, disabled, title, hint, label, onFiles }: { accept: string; multiple?: boolean; disabled?: boolean; title: string; hint: string; label: string; onFiles: (f: File[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const open = () => { if (!disabled) ref.current?.click(); };
  return (
    <div className={`cz-drop${over ? " over" : ""}`} role="button" tabIndex={disabled ? -1 : 0} aria-label={label} aria-disabled={disabled}
      onClick={open} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) onFiles(Array.from(e.dataTransfer.files)); }}>
      <b>{title}</b><span>{hint}</span>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </div>
  );
}

export function Compare({ orig, out, extra }: { orig: number; out: number; extra?: string }) {
  const p = savedPct(orig, out);
  return (
    <>
      <div className="cz-cmp"><div><small>Original</small><b>{fmtSize(orig)}</b></div><div><small>Compressed</small><b className="cz-save">{fmtSize(out)}</b></div></div>
      <p className="cz-save" style={{ margin: "10px 0 0" }}>{p > 0 ? `${p}% smaller` : "Not smaller"}{extra ? ` · ${extra}` : ""} · results vary by file</p>
    </>
  );
}

export function Progress({ pct, label }: { pct: number; label: string }) {
  return (<div><div className="bar" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div><p className="cz-mut" role="status">{label} {pct}%</p></div>);
}
