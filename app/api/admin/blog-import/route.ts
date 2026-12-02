import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import mammoth from "mammoth";
import { authorize, sameOrigin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/audit";
import { parseWordHtml, fillAlt } from "@/lib/blogImport";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_FILE = 4 * 1024 * 1024; // stays under typical serverless request limits
const MAX_IMG = 4 * 1024 * 1024, MAX_IMAGES = 15;
const IMG: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" };
const err = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  const me = await authorize("editor");
  if (!me || !sameOrigin(req)) return err("Forbidden", 403);
  let file: FormDataEntryValue | null;
  try { file = (await req.formData()).get("file"); } catch { return err("Could not read the upload."); }
  if (!(file instanceof File) || file.size === 0) return err("Choose a Word (.docx) file.");
  if (!/\.docx$/i.test(file.name)) return err("Only .docx files are supported. In Word use File → Save As → Word Document (.docx).");
  if (file.size > MAX_FILE) return err("The file must be 4 MB or smaller.");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) return err("That does not look like a valid .docx file.");

  const sb = createClient(); const uploaded: string[] = []; let skipped = 0; let firstUrl = "";
  try {
    const result = await mammoth.convertToHtml({ buffer }, {
      styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => p:fresh"],
      convertImage: mammoth.images.imgElement(async (image: any) => {
        const ext = IMG[image.contentType as string];
        if (!ext || uploaded.length >= MAX_IMAGES) { skipped++; return { src: "" }; }
        const bytes: Buffer = await image.read();
        if (bytes.length > MAX_IMG) { skipped++; return { src: "" }; }
        const path = `blog-import/${randomUUID()}.${ext}`;
        const up = await sb.storage.from("media").upload(path, bytes, { contentType: image.contentType, cacheControl: "3600" });
        if (up.error) { skipped++; return { src: "" }; }
        const alt = String(image.altText ?? "").slice(0, 200);
        await sb.from("media_assets").insert({ storage_path: path, title: null, alt_text: alt || null, folder: "blog-import", mime_type: image.contentType, size_bytes: bytes.length, uploaded_by: me.id });
        const url = sb.storage.from("media").getPublicUrl(path).data.publicUrl;
        uploaded.push(url); if (!firstUrl) firstUrl = url;
        return { src: url, alt };
      }),
    } as any);
    const html = result.value.replace(/<img\b[^>]*\bsrc=""[^>]*>/gi, "");
    const parsed = parseWordHtml(html, { firstImageUrl: firstUrl });
    const alt = parsed.fields.target_keyword || parsed.fields.title;
    if (alt && /<img\b[^>]*alt=""/i.test(parsed.html)) { parsed.html = fillAlt(parsed.html, alt); parsed.filled.push("image alt text"); }
    if (uploaded.length) parsed.filled.push(`${uploaded.length} image${uploaded.length > 1 ? "s" : ""} uploaded to the media library`);
    if (skipped) parsed.warnings.push(`${skipped} image${skipped > 1 ? "s were" : " was"} skipped (only PNG, JPEG and GIF up to 4 MB, max ${MAX_IMAGES} per file).`);
    await logActivity(sb, me.id, "article_import", "post", undefined, { file: file.name.slice(0, 80), words: parsed.words });
    return NextResponse.json(parsed);
  } catch {
    return err("Could not read this Word file. Make sure it is a valid .docx and not password protected.");
  }
}
