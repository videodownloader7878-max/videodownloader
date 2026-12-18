// Image re-encoding on a canvas. Runs inside a Web Worker (OffscreenCanvas) or, as a fallback, on the main thread.
export type ImgType = "image/jpeg" | "image/png" | "image/webp";
export type ImgOpts = { type: ImgType; quality: number; maxSide: number };
export async function compressImage(src: Blob, o: ImgOpts) {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(src); } catch { throw new Error("decode"); }
  let w = bmp.width, h = bmp.height;
  const m = Math.max(w, h);
  if (o.maxSide > 0 && m > o.maxSide) { const k = o.maxSide / m; w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); }
  const off = typeof OffscreenCanvas !== "undefined";
  const canvas = (off ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h })) as OffscreenCanvas & HTMLCanvasElement;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error("canvas");
  if (o.type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); } // JPEG has no transparency
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob: Blob | null = off ? await canvas.convertToBlob({ type: o.type, quality: o.quality }) : await new Promise<Blob | null>((r) => canvas.toBlob(r, o.type, o.quality));
  if (!blob || blob.type !== o.type) throw new Error("format"); // e.g. a browser that cannot write WebP
  return { blob, width: w, height: h };
}
