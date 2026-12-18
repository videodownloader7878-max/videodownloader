// The four Compressors. Kept apart from lib/tools.ts on purpose: that list drives the downloader pages and homepage.
// Admin on/off, usage tracking and the sitemap use these slugs through the shared checks (see COMPRESSORS.md).
export type Compressor = { slug: string; name: string; short: string; glyph: string; bg: string };
export const compressors: Compressor[] = [
  { slug: "video-compressor", name: "Video Compressor", short: "Shrink MP4, MOV, WebM and MKV for WhatsApp, email or any size you choose.", glyph: "🎬", bg: "#e5484d" },
  { slug: "image-compressor", name: "Image Compressor", short: "Compress JPG, PNG and WebP in batches. Convert to WebP where it helps.", glyph: "🖼", bg: "#1fa77a" },
  { slug: "pdf-compressor", name: "PDF Compressor", short: "Reduce PDF size with safe optimization, image recompression or a strong mode.", glyph: "📄", bg: "#d9822b" },
  { slug: "file-compressor", name: "File Compressor", short: "Create ZIP or GZIP files, and see honestly which formats cannot shrink further.", glyph: "🗜", bg: "#6a5bd0" },
];
export const COMPRESSOR_SLUGS = compressors.map((c) => c.slug);
export const isCompressor = (slug: string) => COMPRESSOR_SLUGS.includes(slug);
// Paths that count as "inside Compressors" for the header highlight.
export const COMPRESSOR_PATHS = ["/compressors", ...COMPRESSOR_SLUGS.map((s) => `/${s}`)];
