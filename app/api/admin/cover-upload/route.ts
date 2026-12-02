import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { authorize, sameOrigin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/audit";
export const dynamic = "force-dynamic";
const MAX = 4 * 1024 * 1024; // stays under typical serverless request limits
const TYPES: Record<string, { ext: string; ok: (b: Uint8Array) => boolean }> = {
  "image/png": { ext: "png", ok: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/jpeg": { ext: "jpg", ok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/gif": { ext: "gif", ok: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  "image/webp": { ext: "webp", ok: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
};
const err = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
// Uploads a cover image for an article and returns its public URL (JSON, used by the article form).
export async function POST(req: Request) {
  const me = await authorize("editor");
  if (!me || !sameOrigin(req)) return err("Forbidden", 403);
  let f: FormData; try { f = await req.formData(); } catch { return err("Could not read the upload."); }
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return err("Choose an image file.");
  if (file.size > MAX) return err("Image must be 4 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer()); const t = TYPES[file.type];
  if (!t || !t.ok(bytes)) return err("Only PNG, JPEG, GIF and WebP images are allowed.");
  const sb = createClient(); const path = `covers/${randomUUID()}.${t.ext}`;
  const up = await sb.storage.from("media").upload(path, bytes, { contentType: file.type, cacheControl: "3600" });
  if (up.error) return err(up.error.message, 500);
  const title = String(f.get("title") ?? "").replace(/[\u0000-\u001F]/g, "").trim().slice(0, 120);
  const ins = await sb.from("media_assets").insert({ storage_path: path, title: title || null, alt_text: title || null, folder: "covers", mime_type: file.type, size_bytes: file.size, uploaded_by: me.id }).select("id").single();
  if (ins.error) { await sb.storage.from("media").remove([path]); return err(ins.error.message, 500); }
  await logActivity(sb, me.id, "media_upload", "media_asset", ins.data.id, { folder: "covers" });
  return NextResponse.json({ url: sb.storage.from("media").getPublicUrl(path).data.publicUrl });
}
