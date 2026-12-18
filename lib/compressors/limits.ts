// Limits, presets and small helpers shared by the compressor tools. Change numbers here only.
export const MB = 1024 * 1024;
export const LIMITS = {
  video: 300 * MB,
  image: 30 * MB, imageCount: 30,
  pdf: 100 * MB, pdfStrongPages: 300,
  file: 200 * MB, fileCount: 20, unzipTotal: 500 * MB,
};
export const fmtSize = (b: number) => (b >= MB ? `${(b / MB).toFixed(b >= 10 * MB ? 0 : 1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`);
export const savedPct = (orig: number, out: number) => (orig > 0 ? Math.round((1 - out / orig) * 100) : 0);
export const extOf = (n: string) => (n.includes(".") ? n.split(".").pop()!.toLowerCase() : "");
export const baseName = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").trim() || "file";
export const VIDEO_EXT = ["mp4", "mov", "webm", "mkv", "avi", "m4v", "3gp", "wmv", "flv", "mpg", "mpeg", "ogv"];
export const IMAGE_EXT = ["jpg", "jpeg", "png", "webp"];

// Where the video will be sent. Platform limits change, so the numbers live here (WhatsApp: official help page, video
// limit 64 MB at 480p on slower connections and 100 MB at 720p on faster ones; documents up to 2 GB).
export type GoalId = "whatsapp" | "whatsapp-small" | "email" | "custom" | "manual";
export const VIDEO_GOALS: { id: GoalId; label: string; sub: string; targetMB: number; maxHeight: number }[] = [
  { id: "whatsapp", label: "WhatsApp", sub: "up to 64 MB", targetMB: 64, maxHeight: 720 },
  { id: "whatsapp-small", label: "WhatsApp small", sub: "about 16 MB", targetMB: 16, maxHeight: 480 },
  { id: "email", label: "Email", sub: "about 20 MB", targetMB: 20, maxHeight: 720 },
  { id: "custom", label: "Custom size", sub: "you choose MB", targetMB: 0, maxHeight: 0 },
  { id: "manual", label: "Manual", sub: "Low / Medium / High", targetMB: 0, maxHeight: 0 },
];

// File-type check by content, not only by name (a renamed or damaged file is caught early).
export type Kind = "jpeg" | "png" | "webp" | "pdf" | "zip" | "unknown";
export function sniff(b: Uint8Array): Kind {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "pdf";
  if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05)) return "zip";
  return "unknown";
}
export const head = async (f: Blob, n = 16) => new Uint8Array(await f.slice(0, n).arrayBuffer());

// Formats that are already compressed: zipping them saves little or nothing.
export const ALREADY_COMPRESSED = ["mp4", "m4v", "mov", "mkv", "webm", "avi", "wmv", "flv", "3gp", "mpg", "mpeg", "jpg", "jpeg", "png", "webp", "gif", "avif", "heic", "mp3", "aac", "m4a", "ogg", "opus", "flac", "zip", "rar", "7z", "gz", "tgz", "bz2", "xz", "zst", "docx", "xlsx", "pptx", "odt", "jar", "apk"];
export const hintFor = (ext: string): { text: string; to?: string } | null => {
  if (VIDEO_EXT.includes(ext)) return { text: "Videos are already compressed. Zipping them barely helps; the Video Compressor can reduce them properly.", to: "/video-compressor" };
  if (IMAGE_EXT.includes(ext)) return { text: "Images are already compressed. Zipping barely helps; the Image Compressor can reduce them.", to: "/image-compressor" };
  if (ext === "pdf") return { text: "PDFs are usually compressed inside. The PDF Compressor can optimize them.", to: "/pdf-compressor" };
  if (ALREADY_COMPRESSED.includes(ext)) return { text: `.${ext} files are already compressed, so expect little or no saving.` };
  return null;
};
