// Downloads the two tools the YouTube downloader needs into ./bin at build time, pinned by version and SHA-256:
//   - yt-dlp 2026.11.23 standalone Linux build (Unlicense) https://github.com/yt-dlp/yt-dlp
//   - FFmpeg 6.0 static Linux build (GPL; via the ffmpeg-static b6.0 release) https://github.com/eugeneware/ffmpeg-static
// Non-fatal: if anything fails, the build continues and the YouTube tool reports that downloads aren't available.
// Only runs on Linux x64 (Vercel's build and runtime platform).
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const TOOLS = [
  { name: "yt-dlp", url: "https://github.com/yt-dlp/yt-dlp/releases/download/2026.11.23/yt-dlp_linux", sha256: "249ddb058234276bc449b9cd9492aad9f133bda5923c61a9e39983ae114ef17d", gzip: false },
  { name: "ffmpeg", url: "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-linux-x64.gz", sha256: "17c1ae10b52ac499180679fe6ba77e17642390c4eedb0f1e3b0ac045da55128f", gzip: true },
];

if (process.platform !== "linux" || process.arch !== "x64") {
  console.warn(`[youtube-tools] skipped: ${process.platform}/${process.arch} (Linux x64 only)`);
  process.exit(0);
}
mkdirSync("bin", { recursive: true });
for (const t of TOOLS) {
  const out = `bin/${t.name}`;
  try {
    if (existsSync(out) && existsSync(`${out}.sha256`) && readFileSync(`${out}.sha256`, "utf8").trim() === t.sha256) { console.log(`[youtube-tools] ${t.name}: cached`); continue; }
    const r = await fetch(t.url, { signal: AbortSignal.timeout(120_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = Buffer.from(await r.arrayBuffer());
    const sum = createHash("sha256").update(data).digest("hex");
    if (sum !== t.sha256) throw new Error(`checksum mismatch ${sum}`);
    writeFileSync(out, t.gzip ? gunzipSync(data) : data);
    chmodSync(out, 0o755);
    writeFileSync(`${out}.sha256`, t.sha256);
    console.log(`[youtube-tools] ${t.name}: ok`);
  } catch (e) {
    console.warn(`[youtube-tools] ${t.name}: not installed (${e instanceof Error ? e.message : e}). YouTube downloads will be unavailable.`);
  }
}
