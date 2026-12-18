// Copies the pdf.js files used by the PDF Compressor's Strong mode into /public/pdfjs (same idea as copy-ffmpeg.mjs).
import { cpSync, mkdirSync, existsSync } from "node:fs";
const src = "node_modules/pdfjs-dist/build";
if (!existsSync(src)) { console.warn("pdfjs-dist not found; skipping copy"); process.exit(0); }
mkdirSync("public/pdfjs", { recursive: true });
for (const f of ["pdf.min.js", "pdf.worker.min.js"]) cpSync(`${src}/${f}`, `public/pdfjs/${f}`);
