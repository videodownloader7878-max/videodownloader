import { compressImage, type ImgOpts } from "@/lib/compressors/imageCore";
const ctx = self as unknown as { onmessage: ((e: MessageEvent) => void) | null; postMessage: (m: unknown) => void };
ctx.onmessage = async (e: MessageEvent<{ id: number; file: Blob } & ImgOpts>) => {
  const { id, file, type, quality, maxSide } = e.data;
  try { const r = await compressImage(file, { type, quality, maxSide }); ctx.postMessage({ id, blob: r.blob, width: r.width, height: r.height }); }
  catch (err) { ctx.postMessage({ id, error: (err as Error).message || "failed" }); }
};
