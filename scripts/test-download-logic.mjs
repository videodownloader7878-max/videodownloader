// Offline tests for the link-checking logic (no internet needed). Run: npm run test:download
import { createRequire } from "node:module";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";
import http from "node:http";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const out = mkdtempSync(join(tmpdir(), "dl-"));
for (const f of ["lib/tools.ts", "lib/adapters.ts", "lib/net/safeFetch.ts", "lib/platform.ts", "lib/download-utils.ts", "lib/download/license.ts", "lib/download/sources.ts", "lib/download/check.ts", "lib/social/facebook.ts", "lib/social/youtube.ts", "lib/embed/providers.ts", "lib/social/cobalt.ts", "lib/social/tikwm.ts", "lib/social/instagram.ts", "lib/social/twitter.ts", "lib/social/services.ts", "lib/social/pagemeta.ts"]) {
  const js = ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  mkdirSync(dirname(join(out, f)), { recursive: true }); writeFileSync(join(out, f.replace(/\.ts$/, ".js")), js);
}
const L = (f) => require(join(out, f));
const { isPrivateIp, unsafeUrlReason, safeLookup, probe, SafeFetchError } = L("lib/net/safeFetch.js");
const { detectPlatform } = L("lib/platform.js");
const { withExtension, safeFilename, downloadMedia, DownloadError, MAX_BLOB_BYTES } = L("lib/download-utils.js");
const { classifyLicense } = L("lib/download/license.js");
const { identifySource } = L("lib/download/sources.js");
const { checkSource, InputError } = L("lib/download/check.js");
let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log("PASS", name); }, (e) => { console.log("FAIL", name, "\n  ", e.message); process.exitCode = 1; });

await ok("private / unsafe IPs are blocked", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "not-an-ip"]) assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "151.101.1.1", "2606:4700:4700::1111"]) assert.equal(isPrivateIp(ip), false, ip);
});
await ok("unsafe URLs are rejected before any request", () => {
  for (const u of ["ftp://a.com/x.mp4", "http://user:pw@a.com/x.mp4", "https://a.com:8443/x.mp4", "http://localhost/x.mp4", "http://127.0.0.1/x.mp4", "http://[::1]/x.mp4", "http://2130706433/x.mp4", "http://169.254.169.254/latest", "http://intranet/x.mp4", "http://printer.local/x.mp4"])
    assert.ok(unsafeUrlReason(new URL(u)), u);
  assert.equal(unsafeUrlReason(new URL("https://example.com/video.mp4")), null);
});
await ok("DNS answers that point at private addresses are refused at connect time", async () => {
  const err = await new Promise((res) => safeLookup("localhost", {}, (e) => res(e)));
  assert.equal(err?.code, "EBLOCKED");
});
await ok("probe() refuses a live local server (SSRF)", async () => {
  const srv = http.createServer((q, r) => { r.end("secret"); }).listen(0, "127.0.0.1"); await new Promise((r) => srv.on("listening", r));
  try { await assert.rejects(probe(new URL(`http://127.0.0.1:${srv.address().port}/a.mp4`)), SafeFetchError); } finally { srv.close(); }
});
await ok("license classification", () => {
  assert.equal(classifyLicense("https://creativecommons.org/licenses/by/4.0/").name, "CC BY 4.0");
  const nc = classifyLicense("http://creativecommons.org/licenses/by-nc-sa/3.0/"); assert.equal(nc.name, "CC BY-NC-SA 3.0"); assert.ok(nc.notes.some((x) => /Non-commercial/.test(x)));
  assert.equal(classifyLicense("https://creativecommons.org/publicdomain/zero/1.0/").kind, "pd");
  assert.equal(classifyLicense("https://example.com/licenses/by/4.0/"), null);
  assert.equal(classifyLicense("All rights reserved"), null); assert.equal(classifyLicense(undefined), null);
});
await ok("detectPlatform", () => {
  const cases = [["https://www.youtube.com/watch?v=a", "youtube"], ["https://youtu.be/a", "youtube"], ["https://m.youtube.com/watch?v=a", "youtube"], ["https://music.youtube.com/x", "youtube"],
    ["https://fb.watch/abc", "facebook"], ["https://www.facebook.com/watch/?v=1", "facebook"], ["https://web.facebook.com/x", "facebook"], ["http://instagram.com/reel/x", "instagram"],
    ["https://www.tiktok.com/@a/video/1", "tiktok"], ["https://vm.tiktok.com/x", "tiktok"], ["  https://WWW.YouTube.com/x  ", "youtube"],
    ["https://notyoutube.com/x", "unknown"], ["https://youtube.com.evil.example/x", "unknown"], ["https://evil.example/youtube.com", "unknown"], ["ftp://youtube.com/x", "unknown"],
    ["javascript:alert(1)", "unknown"], ["", "unknown"], ["not a url", "unknown"], ["https://x.com/a/status/1", "unknown"], ["https://example.com/a.mp4", "unknown"]];
  for (const [u, want] of cases) assert.equal(detectPlatform(u), want, u);
});
await ok("source identification", () => {
  assert.equal(identifySource("https://www.youtube.com/watch?v=abc").kind, "social");
  assert.equal(identifySource("https://www.facebook.com/watch/?v=1").kind, "social");
  assert.equal(identifySource("https://x.com/u/status/1").kind, "social");
  assert.equal(identifySource("https://archive.org/details/Some_Item-1").id, "Some_Item-1");
  assert.equal(identifySource("https://commons.wikimedia.org/wiki/File:Big_Buck_Bunny.webm").id, "File:Big Buck Bunny.webm");
  assert.equal(identifySource("https://rr3---sn.googlevideo.com/videoplayback.mp4").kind, "blocked_cdn");
  assert.equal(identifySource("https://scontent.xx.fbcdn.net/v/clip.mp4").kind, "blocked_cdn");
  assert.equal(identifySource("https://example.com/live/index.m3u8").kind, "manifest");
  assert.equal(identifySource("https://example.com/clip.mp4?x=1").kind, "direct");
  for (const bad of ["", "hello", "javascript:alert(1)", "file:///etc/passwd", "https://example.com/page.html", "https://u:p@example.com/a.mp4", "https://archive.org/", "https://commons.wikimedia.org/wiki/Main_Page"]) assert.equal(identifySource(bad).kind, "invalid", bad);
});
await ok("social platforms are NOT_SUPPORTED with official alternatives and no download buttons", async () => {
  for (const u of ["https://www.youtube.com/watch?v=abc", "https://www.instagram.com/reel/x/", "https://www.tiktok.com/@a/video/1", "https://www.facebook.com/watch/?v=1", "https://x.com/a/status/1"]) {
    const r = await checkSource(u, true); assert.equal(r.permission, "NOT_SUPPORTED", u); assert.equal(r.options.length, 0); assert.ok(r.alternatives?.length);
  }
});
await ok("invalid input throws InputError", async () => { await assert.rejects(checkSource("nope", true), InputError); });
const archiveJson = (lic) => ({ metadata: { title: "Test Film", creator: "Jane", mediatype: "movies", ...(lic ? { licenseurl: lic } : {}) },
  files: [{ name: "film.mp4", format: "MPEG4", size: "5000000", source: "derivative" }, { name: "sub dir/film.ogv", format: "Ogg Video", size: "9000000" }, { name: "meta.xml", format: "Metadata" }] });
await ok("Internet Archive with a CC license -> AUTHORIZED with direct archive.org download links", async () => {
  const r = await checkSource("https://archive.org/details/test_item", false, { probe, fetchJson: async () => archiveJson("https://creativecommons.org/licenses/by/4.0/") });
  assert.equal(r.permission, "AUTHORIZED"); assert.equal(r.license.name, "CC BY 4.0"); assert.equal(r.options.length, 2);
  assert.equal(r.options[0].url, "https://archive.org/download/test_item/sub%20dir/film.ogv"); assert.ok(r.options.every((o) => o.url.startsWith("https://archive.org/download/")));
});
await ok("Internet Archive without a license -> UNVERIFIED, buttons only after the declaration, status never upgraded", async () => {
  const deps = { probe, fetchJson: async () => archiveJson(undefined) };
  const a = await checkSource("https://archive.org/details/test_item", false, deps); assert.equal(a.permission, "UNVERIFIED"); assert.equal(a.options.length, 0); assert.equal(a.requiresDeclaration, true);
  const b = await checkSource("https://archive.org/details/test_item", true, deps); assert.equal(b.permission, "UNVERIFIED"); assert.equal(b.options.length, 2);
});
await ok("Internet Archive restricted / missing / wrong type -> NOT_SUPPORTED", async () => {
  const run = (json) => checkSource("https://archive.org/details/x", true, { probe, fetchJson: async () => json });
  assert.equal((await run(null)).permission, "NOT_SUPPORTED");
  assert.equal((await run({ ...archiveJson(), is_dark: true })).permission, "NOT_SUPPORTED");
  assert.equal((await run({ metadata: { mediatype: "texts" }, files: [] })).permission, "NOT_SUPPORTED");
});
const commonsJson = (over = {}) => ({ query: { pages: [{ title: "File:A.webm", imageinfo: [{ url: "https://upload.wikimedia.org/wikipedia/commons/a/a1/A.webm", thumburl: "https://upload.wikimedia.org/t.jpg", size: 2000000, mime: "video/webm", mediatype: "VIDEO",
  extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" }, Artist: { value: "<a href='x'>Ann</a>" }, ObjectName: { value: "A clip" } }, ...over }] }] } });
await ok("Wikimedia Commons file with a license -> AUTHORIZED", async () => {
  const r = await checkSource("https://commons.wikimedia.org/wiki/File:A.webm", false, { probe, fetchJson: async () => commonsJson() });
  assert.equal(r.permission, "AUTHORIZED"); assert.equal(r.creator, "Ann"); assert.equal(r.options[0].url, "https://upload.wikimedia.org/wikipedia/commons/a/a1/A.webm");
});
await ok("Commons file whose URL is not on upload.wikimedia.org is refused", async () => {
  const r = await checkSource("https://commons.wikimedia.org/wiki/File:A.webm", false, { probe, fetchJson: async () => commonsJson({ url: "https://evil.example/a.webm" }) });
  assert.equal(r.permission, "NOT_SUPPORTED"); assert.equal(r.options.length, 0);
});
const head = (status, headers, finalHost = "files.example.org") => ({ probe: async () => ({ finalUrl: new URL(`https://${finalHost}/clip.mp4`), status, headers }), fetchJson: async () => null });
await ok("direct MP4: UNVERIFIED, button only after declaration", async () => {
  const d = head(200, { "content-type": "video/mp4", "content-length": "1048576" });
  const a = await checkSource("https://files.example.org/clip.mp4", false, d); assert.equal(a.permission, "UNVERIFIED"); assert.equal(a.options.length, 0); assert.equal(a.sizeBytes, 1048576);
  const b = await checkSource("https://files.example.org/clip.mp4", true, d); assert.equal(b.permission, "UNVERIFIED"); assert.equal(b.options.length, 1); assert.equal(b.options[0].url, "https://files.example.org/clip.mp4");
});
await ok("direct link: ranged response gives the real size", async () => {
  const r = await checkSource("https://files.example.org/clip.mp4", true, head(206, { "content-type": "video/mp4", "content-range": "bytes 0-0/987654" })); assert.equal(r.sizeBytes, 987654);
});
await ok("direct link: web pages, playlists and images are refused", async () => {
  for (const ct of ["text/html; charset=utf-8", "application/vnd.apple.mpegurl", "application/dash+xml", "image/png", "application/json"]) {
    const r = await checkSource("https://files.example.org/clip.mp4", true, head(200, { "content-type": ct })); assert.equal(r.permission, "NOT_SUPPORTED", ct); assert.equal(r.options.length, 0);
  }
});
await ok("direct link: expired / forbidden / missing are explained", async () => {
  for (const [s, re] of [[404, /no longer available/], [410, /no longer available/], [403, /refused access/], [401, /refused access/], [500, /unexpected status/]]) {
    const r = await checkSource("https://files.example.org/clip.mp4", true, head(s, {})); assert.equal(r.permission, "NOT_SUPPORTED"); assert.match(r.reason, re);
  }
});
await ok("direct link redirecting to another platform's video servers is refused", async () => {
  const r = await checkSource("https://files.example.org/clip.mp4", true, head(200, { "content-type": "video/mp4" }, "rr1---sn-abc.googlevideo.com")); assert.equal(r.permission, "NOT_SUPPORTED"); assert.equal(r.options.length, 0);
});
await ok("octet-stream is accepted only for real media extensions", async () => {
  const good = await checkSource("https://files.example.org/clip.mp4", true, head(200, { "content-type": "application/octet-stream" })); assert.equal(good.permission, "UNVERIFIED");
  const d = { probe: async () => ({ finalUrl: new URL("https://files.example.org/clip.exe"), status: 200, headers: { "content-type": "application/octet-stream" } }), fetchJson: async () => null };
  const bad = await checkSource("https://files.example.org/clip.mp4", true, d); assert.equal(bad.permission, "NOT_SUPPORTED");
});
// ---- browser helper (stubs for fetch / document / URL.createObjectURL) ----
const clicks = []; globalThis.document = { createElement: () => ({ click() { clicks.push(this); }, remove() {} }), body: { appendChild() {} } };
URL.createObjectURL = () => "blob:test"; URL.revokeObjectURL = () => {}; const realTimeout = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => (ms === 60000 ? 0 : realTimeout(f, ms));
const resp = (body, type, extra = {}) => new Response(body, { status: 200, headers: { "content-type": type, ...extra } });
await ok("filenames: real extension kept, otherwise taken from the content type (never forced .mp4)", () => {
  assert.equal(withExtension("clip", "video/webm"), "clip.webm"); assert.equal(withExtension("clip.mov", "video/quicktime"), "clip.mov");
  assert.equal(withExtension("My Film", "video/mp4; codecs=avc1"), "My Film.mp4"); assert.equal(withExtension("song", "audio/mpeg"), "song.mp3");
  assert.equal(safeFilename("a/b\\c:d*?.mp4"), "a b c d .mp4"); assert.equal(safeFilename(""), "authorized-video");
});
await ok("downloadMedia: saves a small video with the right name", async () => {
  clicks.length = 0; globalThis.fetch = async () => resp(new Uint8Array(1000), "video/webm", { "content-length": "1000" });
  await downloadMedia("https://files.example.org/a", "My clip"); assert.equal(clicks.at(-1).download, "My clip.webm"); assert.equal(clicks.at(-1).href, "blob:test");
});
await ok("downloadMedia: refuses non-media, bad status and non-http links", async () => {
  globalThis.fetch = async () => resp("<html>", "text/html"); await assert.rejects(downloadMedia("https://a.example/x", "f"), (e) => e instanceof DownloadError && e.reason === "type");
  globalThis.fetch = async () => new Response("no", { status: 404, headers: { "content-type": "video/mp4" } }); await assert.rejects(downloadMedia("https://a.example/x", "f"), (e) => e.reason === "http");
  await assert.rejects(downloadMedia("ftp://a.example/x", "f"), (e) => e.reason === "other"); await assert.rejects(downloadMedia("nope", "f"), (e) => e.reason === "other");
});
await ok("downloadMedia: CORS / network failure is reported so the page can fall back to a link", async () => {
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); }; await assert.rejects(downloadMedia("https://a.example/x", "f"), (e) => e.reason === "cors");
});
await ok("downloadMedia: files over 100 MB are stopped by header and by streaming, without being kept", async () => {
  globalThis.fetch = async () => resp("x", "video/mp4", { "content-length": String(MAX_BLOB_BYTES + 1) }); await assert.rejects(downloadMedia("https://a.example/x", "f"), (e) => e.reason === "size");
  let pulled = 0; const chunk = new Uint8Array(8 * 1024 * 1024);
  const stream = new ReadableStream({ pull(c) { pulled++; if (pulled > 40) return c.close(); c.enqueue(chunk); } });
  globalThis.fetch = async () => resp(stream, "video/mp4"); await assert.rejects(downloadMedia("https://a.example/x", "f"), (e) => e.reason === "size");
  assert.ok(pulled <= 15, `read too much: ${pulled} chunks`);
});
// ---- Facebook public video download (stubbed network) ----
const { parseFacebookHtml, cleanTitle, fetchFacebookVideo, NOT_PUBLIC } = L("lib/social/facebook.js");
const fbPage = (hd, sd, title = "2.8M views &#xb7; 1.3K reactions | My clip | Facebook") =>
  `<html><head><meta property="og:title" content="${title}" /></head><body><script>{"browser_native_sd_url":${JSON.stringify(sd)},"browser_native_hd_url":${JSON.stringify(hd)}}</script></body></html>`;
const HD = "https://video.xx.fbcdn.net/v/hd.mp4?oh=1&oe=2", SD = "https://video.xx.fbcdn.net/v/sd.mp4?oh=1&oe=2";
await ok("facebook: parses HD and SD links and cleans the title", () => {
  const v = parseFacebookHtml(fbPage(HD, SD));
  assert.equal(v.title, "My clip"); assert.deepEqual(v.options.map((o) => o.label), ["HD", "SD"]); assert.equal(v.options[0].url, HD);
  assert.equal(cleanTitle("Some title | Facebook"), "Some title"); assert.equal(cleanTitle(""), "Facebook video"); assert.equal(cleanTitle("Facebook"), "Facebook video");
});
await ok("facebook: regional video edges are rewritten to the global CDN host, query kept", () => {
  const v = parseFacebookHtml(fbPage("https://video-iad6-1.xx.fbcdn.net/o1/v/t2/a.mp4?oh=SIG&oe=EXP", "https://video.flhe23-1.fna.fbcdn.net/v/b.mp4?oh=S2"));
  assert.equal(v.options[0].url, "https://video.xx.fbcdn.net/o1/v/t2/a.mp4?oh=SIG&oe=EXP");
  assert.equal(v.options[1].url, "https://video.xx.fbcdn.net/v/b.mp4?oh=S2");
});
await ok("facebook: links that are not on fbcdn.net or not https are ignored", () => {
  assert.equal(parseFacebookHtml(fbPage("https://evil.example/a.mp4", "http://video.xx.fbcdn.net/a.mp4")), null);
  assert.equal(parseFacebookHtml("<html>login required</html>"), null);
  const only = parseFacebookHtml(fbPage("https://evil.example/a.mp4", SD)); assert.equal(only.options.length, 1); assert.equal(only.options[0].label, "SD");
});
const stubFetch = (routes) => async (url, init = {}) => {
  const r = routes(String(url), init); if (r instanceof Error) throw r;
  return new Response(r.body ?? null, { status: r.status ?? 200, headers: r.headers ?? {} });
};
await ok("facebook: public video returns options with sizes, following facebook redirects", async () => {
  const f = stubFetch((u, init) => {
    if (u.startsWith("https://fb.watch/")) return { status: 302, headers: { location: "https://www.facebook.com/watch/?v=1" } };
    if (u.startsWith("https://www.facebook.com/watch/")) return { body: fbPage(HD, SD) };
    if (init.method === "HEAD") return { headers: { "content-length": u.includes("hd") ? "5000000" : "1000000" } };
    return { status: 500 };
  });
  const r = await fetchFacebookVideo(new URL("https://fb.watch/abc/"), f);
  assert.equal(r.ok, true); assert.deepEqual(r.video.options.map((o) => o.size), [5000000, 1000000]);
});
await ok("facebook: size falls back to a range request when HEAD fails", async () => {
  const f = stubFetch((u, init) => u.includes("facebook.com") ? { body: fbPage(HD, SD) } : init.method === "HEAD" ? { status: 405 } : { status: 206, headers: { "content-range": "bytes 0-0/777" } });
  const r = await fetchFacebookVideo(new URL("https://www.facebook.com/x/videos/1/"), f); assert.deepEqual(r.video.options.map((o) => o.size), [777, 777]);
});
await ok("facebook: redirects off Facebook, login walls, missing and private videos are refused", async () => {
  const off = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => ({ status: 302, headers: { location: "http://127.0.0.1/a" } })));
  assert.equal(off.ok, false);
  const login = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => ({ status: 302, headers: { location: "https://www.facebook.com/login/?next=x" } })));
  assert.equal(login.ok, false); assert.equal(login.reason, NOT_PUBLIC);
  const missing = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => ({ status: 400 }))); assert.equal(missing.reason, NOT_PUBLIC);
  const priv = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => ({ body: "<html>no video</html>" }))); assert.equal(priv.reason, NOT_PUBLIC);
  const loop = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => ({ status: 302, headers: { location: "https://www.facebook.com/x" } }))); assert.equal(loop.ok, false);
  const down = await fetchFacebookVideo(new URL("https://www.facebook.com/x"), stubFetch(() => new Error("timeout"))); assert.equal(down.ok, false);
});
await ok("facebook: short share links (/share/v/…) resolve; requests carry browser navigation headers", async () => {
  const page = '<meta property="og:title" content="Shared reel | Facebook"><script>"browser_native_hd_url":"https:\\/\\/video.xx.fbcdn.net\\/v\\/hd.mp4","browser_native_sd_url":"https:\\/\\/video.xx.fbcdn.net\\/v\\/sd.mp4"</script>';
  const f = stubFetch((u, init) => {
    const h = new Headers(init.headers ?? {});
    if (u.startsWith("https://www.facebook.com/share/v/")) return h.get("sec-fetch-site") === "none" ? { status: 302, headers: { location: "https://www.facebook.com/reel/123/?rdid=x" } } : { status: 400 };
    if (u.startsWith("https://www.facebook.com/reel/123/")) return { body: page };
    if (u.includes("fbcdn.net")) return { headers: { "content-length": "4242" } };
    return { status: 404 };
  });
  const r = await fetchFacebookVideo(new URL("https://www.facebook.com/share/v/19wJ95VSST/"), f);
  assert.equal(r.ok, true, r.reason); assert.deepEqual(r.video.options.map((o) => o.label), ["HD", "SD"]);
});
await ok("authorized downloader points Facebook links to the Facebook Downloader", async () => {
  const r = await checkSource("https://www.facebook.com/watch/?v=1", true); assert.equal(r.permission, "NOT_SUPPORTED"); assert.match(r.reason, /facebook-downloader/);
});
// Official embedded players (YouTube, TikTok, Instagram): watch only, never a download link, never platform HTML.
const { youtubeId, tiktokId, instagramCode, twitterId, resolveEmbed, EMBED_HOSTS, EMBED_SLUGS, GONE, NOT_EMBEDDABLE } = L("lib/embed/providers.js");
const json = (o, status = 200) => ({ status, body: JSON.stringify(o), headers: { "content-type": "application/json" } });
await ok("embed: YouTube IDs are read from every official link shape and nothing else", () => {
  for (const [u, id] of [["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5", "dQw4w9WgXcQ"], ["https://youtu.be/dQw4w9WgXcQ?si=x", "dQw4w9WgXcQ"], ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/abcdefghijk", "abcdefghijk"], ["https://www.youtube.com/embed/abc-efg_ijk", "abc-efg_ijk"], ["https://www.youtube.com/live/abcdefghijk", "abcdefghijk"]]) assert.equal(youtubeId(new URL(u)), id, u);
  for (const u of ["https://www.youtube.com/", "https://www.youtube.com/watch?v=short", "https://www.youtube.com/@channel", "https://www.youtube.com/watch?v=<script>xx", "https://www.youtube.com/playlist?list=PL1"]) assert.equal(youtubeId(new URL(u)), null, u);
});
await ok("embed: TikTok IDs and Instagram shortcodes are parsed strictly", () => {
  assert.equal(tiktokId(new URL("https://www.tiktok.com/@tiktok/video/7106594312292453675?lang=en")), "7106594312292453675");
  assert.equal(tiktokId(new URL("https://www.tiktok.com/@a/photo/7106594312292453675")), "7106594312292453675");
  for (const u of ["https://www.tiktok.com/@tiktok", "https://www.tiktok.com/@a/video/abc", "https://www.tiktok.com/"]) assert.equal(tiktokId(new URL(u)), null, u);
  assert.deepEqual(instagramCode(new URL("https://www.instagram.com/reel/DgLBIFYxY4O/?igsh=x")), { kind: "reel", code: "DgLBIFYxY4O" });
  assert.deepEqual(instagramCode(new URL("https://www.instagram.com/instagram/reel/DgLBIFYxY4O/")), { kind: "reel", code: "DgLBIFYxY4O" });
  assert.deepEqual(instagramCode(new URL("https://www.instagram.com/p/DgLBIFYxY4O/")), { kind: "p", code: "DgLBIFYxY4O" });
  for (const u of ["https://www.instagram.com/instagram/", "https://www.instagram.com/stories/a/1/", "https://www.instagram.com/explore/"]) assert.equal(instagramCode(new URL(u)), null, u);
});
await ok("embed: YouTube uses youtube-nocookie, keeps only text metadata and maps unavailable videos", async () => {
  const f = stubFetch((u) => u.includes("youtube.com/oembed") ? json({ title: "A title", author_name: "Someone", thumbnail_url: "https://i.ytimg.com/vi/x/hq.jpg", html: "<iframe src=evil></iframe><script>x</script>" }) : { status: 500 });
  const r = await resolveEmbed("youtube", new URL("https://www.youtube.com/watch?v=aaaaaaaaaaa"), f);
  assert.equal(r.ok, true); assert.equal(r.embed.src, "https://www.youtube-nocookie.com/embed/aaaaaaaaaaa?rel=0");
  assert.equal(r.embed.title, "A title"); assert.equal(r.embed.thumbnail, "https://i.ytimg.com/vi/x/hq.jpg"); assert.ok(!JSON.stringify(r).includes("<"), "no HTML passes through");
  const badThumb = await resolveEmbed("youtube", new URL("https://www.youtube.com/watch?v=bbbbbbbbbbb"), stubFetch(() => json({ title: "t", thumbnail_url: "http://evil.example/x.jpg" })));
  assert.equal(badThumb.embed.thumbnail, null);
  assert.equal((await resolveEmbed("youtube", new URL("https://www.youtube.com/watch?v=ccccccccccc"), stubFetch(() => ({ status: 401 })))).reason, NOT_EMBEDDABLE);
  assert.equal((await resolveEmbed("youtube", new URL("https://www.youtube.com/watch?v=ddddddddddd"), stubFetch(() => ({ status: 404 })))).reason, GONE);
  const down = await resolveEmbed("youtube", new URL("https://www.youtube.com/watch?v=eeeeeeeeeee"), stubFetch(() => new Error("timeout")));
  assert.equal(down.ok, true, "an oEmbed outage still shows the official player");
  assert.equal((await resolveEmbed("youtube", new URL("https://www.youtube.com/@channel"), stubFetch(() => ({ status: 500 })))).ok, false);
});
await ok("embed: TikTok uses the Embed Player and short links follow TikTok-only redirects", async () => {
  const direct = await resolveEmbed("tiktok", new URL("https://www.tiktok.com/@tiktok/video/7106594312292453675"), stubFetch(() => { throw new Error("no request expected"); }));
  assert.equal(direct.embed.src, "https://www.tiktok.com/player/v1/7106594312292453675?rel=0");
  const short = await resolveEmbed("tiktok", new URL("https://vm.tiktok.com/ZMabc123/"), stubFetch((u) => u.startsWith("https://vm.tiktok.com/") ? { status: 301, headers: { location: "https://www.tiktok.com/@a/video/7000000000000000001?x=1" } } : { status: 500 }));
  assert.equal(short.embed.src, "https://www.tiktok.com/player/v1/7000000000000000001?rel=0");
  const offsite = await resolveEmbed("tiktok", new URL("https://vm.tiktok.com/ZMoff/"), stubFetch(() => ({ status: 302, headers: { location: "https://evil.example/@a/video/7000000000000000001" } })));
  assert.equal(offsite.ok, false);
  const home = await resolveEmbed("tiktok", new URL("https://vm.tiktok.com/ZMhome/"), stubFetch(() => ({ status: 302, headers: { location: "https://www.tiktok.com/?_r=1" } })));
  assert.equal(home.ok, false);
});
await ok("embed: Instagram uses tokenless oEmbed only to spot missing posts", async () => {
  let called = "";
  const r = await resolveEmbed("instagram", new URL("https://www.instagram.com/reel/AbCdEfGhIjK/"), stubFetch((u) => { called = u; return json({ version: "1.0", html: "<blockquote>x</blockquote><script src=//evil></script>" }); }));
  assert.equal(r.embed.src, "https://www.instagram.com/reel/AbCdEfGhIjK/embed/"); assert.ok(!called.includes("access_token")); assert.ok(called.startsWith("https://graph.facebook.com/instagram_oembed?url="));
  assert.ok(!JSON.stringify(r).includes("<"), "no HTML passes through");
  const gone = await resolveEmbed("instagram", new URL("https://www.instagram.com/p/ZZZZZZZZZZZ/"), stubFetch(() => json({ error: { code: 24 } }, 400)));
  assert.equal(gone.reason, GONE);
  const busy = await resolveEmbed("instagram", new URL("https://www.instagram.com/p/YYYYYYYYYYY/"), stubFetch(() => json({ error: { code: 4 } }, 429)));
  assert.equal(busy.ok, true, "rate limit still shows the official player");
  assert.equal((await resolveEmbed("instagram", new URL("https://www.instagram.com/instagram/"), stubFetch(() => ({ status: 500 })))).ok, false);
});
await ok("embed: every player address is on an official host and only TikTok and Instagram use it", async () => {
  const xe = await resolveEmbed("twitter", new URL("https://x.com/nasa/status/1500000000000000001?s=20"), stubFetch(() => { throw new Error("no request expected"); }));
  assert.equal(xe.embed.src, "https://platform.twitter.com/embed/Tweet.html?dnt=true&id=1500000000000000001"); assert.equal(xe.embed.watchUrl, "https://x.com/i/status/1500000000000000001");
  assert.equal((await resolveEmbed("twitter", new URL("https://x.com/nasa"), stubFetch(() => json({})))).ok, false, "a profile link is not a post");
  const yt = await resolveEmbed("youtube", new URL("https://youtu.be/fffffffffff"), stubFetch(() => json({})));
  const tt = await resolveEmbed("tiktok", new URL("https://www.tiktok.com/@a/video/7000000000000000002"), stubFetch(() => json({})));
  const ig = await resolveEmbed("instagram", new URL("https://www.instagram.com/p/XXXXXXXXXXX/"), stubFetch(() => json({})));
  for (const r of [yt, tt, ig, xe]) { const u = new URL(r.embed.src); assert.equal(u.protocol, "https:"); assert.ok(EMBED_HOSTS.includes(u.hostname), u.hostname); assert.ok(!("download" in r.embed)); }
  assert.deepEqual(Object.keys(EMBED_SLUGS).sort(), ["instagram-downloader", "tiktok-downloader", "twitter-downloader"], "YouTube has real downloads, not a player");
  assert.ok(!("facebook-downloader" in EMBED_SLUGS), "Facebook keeps its downloader");
});
await ok("authorized downloader points YouTube to its downloader and TikTok/Instagram to the official player pages", async () => {
  const yt = await checkSource("https://www.youtube.com/watch?v=abc", true); assert.match(yt.reason, /YouTube Downloader \(\/youtube-downloader\)/); assert.equal(yt.options.length, 0);
  for (const [u, slug] of [["https://www.tiktok.com/@a/video/1", "tiktok-downloader"], ["https://www.instagram.com/reel/x/", "instagram-downloader"], ["https://x.com/a/status/1500000000000000001", "twitter-downloader"]]) {
    const r = await checkSource(u, true); assert.equal(r.permission, "NOT_SUPPORTED"); assert.ok(r.reason.includes(`/${slug}`), r.reason); assert.equal(r.options.length, 0);
  }
});
// YouTube downloads (stock yt-dlp, no cookies / PO tokens / android_vr / impersonation).
const yt = L("lib/social/youtube.js");
const gv = (n) => `https://rr1---sn-abc.googlevideo.com/videoplayback?id=${n}`;
const rawInfo = (over = {}) => ({ id: "aaaaaaaaaaa", title: "Test <b>video</b>", thumbnail: "https://i.ytimg.com/vi/a/hq.jpg", duration: 200, formats: [
  { format_id: "18", url: gv(18), protocol: "https", ext: "mp4", vcodec: "avc1.42001E", acodec: "mp4a.40.2", height: 360, filesize: 1000 },
  { format_id: "136", url: gv(136), protocol: "https", ext: "mp4", vcodec: "avc1.4d401f", acodec: "none", height: 720, filesize: 5000 },
  { format_id: "137", url: gv(137), protocol: "https", ext: "mp4", vcodec: "avc1.640028", acodec: "none", height: 1080, filesize: 9000 },
  { format_id: "398", url: gv(398), protocol: "https", ext: "mp4", vcodec: "av01.0.05M.08", acodec: "none", height: 720, filesize: 3000 },
  { format_id: "140", url: gv(140), protocol: "https", ext: "m4a", vcodec: "none", acodec: "mp4a.40.2", filesize: 700 },
  { format_id: "251", url: gv(251), protocol: "https", ext: "webm", vcodec: "none", acodec: "opus", filesize: 600 },
  { format_id: "hls", url: "https://manifest.googlevideo.com/x.m3u8", protocol: "m3u8_native", ext: "mp4", vcodec: "avc1", acodec: "mp4a", height: 1080 },
  { format_id: "evil", url: "https://evil.example/video.mp4", protocol: "https", ext: "mp4", vcodec: "avc1", acodec: "mp4a", height: 2160 },
], ...over });
await ok("youtube: video IDs come from watch, youtu.be, Shorts, embed and live links only", () => {
  for (const [u, id] of [["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1", "dQw4w9WgXcQ"], ["https://youtu.be/dQw4w9WgXcQ?si=x", "dQw4w9WgXcQ"], ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/3OJYzbkP8Vo", "3OJYzbkP8Vo"], ["https://music.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"], ["https://www.youtube.com/live/abcdefghijk", "abcdefghijk"]]) assert.equal(yt.youtubeVideoId(new URL(u)), id, u);
  for (const u of ["https://www.youtube.com/@YouTube", "https://www.youtube.com/playlist?list=PL1", "https://www.youtube.com/watch?v=short", "https://evil.example/watch?v=dQw4w9WgXcQ"]) assert.equal(yt.youtubeVideoId(new URL(u)), null, u);
});
await ok("youtube: yt-dlp runs without cookies, without android_vr, with Node as the JS runtime", () => {
  const a = yt.ytDlpArgs("dQw4w9WgXcQ").join(" ");
  assert.match(a, /--no-cookies/); assert.match(a, /player_client=default,-android_vr/); assert.match(a, /--js-runtimes node:/); assert.match(a, /--no-config/);
  assert.doesNotMatch(a, /cookies-from-browser|--cookies |po_token|impersonate|--proxy/);
});
await ok("youtube: picks H.264+AAC MP4 only, on googlevideo.com only (360p single file + 480/720/1080p merges + audio)", () => {
  const b = yt.pickFormats(rawInfo());
  assert.equal(b["360"].video.url, gv(18)); assert.equal(b["720"].video.url, gv(136)); assert.equal(b["720"].audio.url, gv(140));
  assert.equal(b["1080"].video.url, gv(137), "1080p H.264 is offered, never the AV1/VP9 stream"); assert.equal(b["1080"].audio.url, gv(140));
  assert.equal(b["480"], null, "no 480p stream: the button is left out instead of repeating 360p");
  assert.deepEqual(yt.YT_QUALITIES, ["1080", "720", "480", "360"]);
  assert.equal(yt.pickAudio(rawInfo()).url, gv(140), "audio-only is the AAC (M4A) track, never opus/webm");
  const withMid = yt.pickFormats(rawInfo({ formats: [...rawInfo().formats, { format_id: "135", url: gv(135), protocol: "https", ext: "mp4", vcodec: "avc1.4d401e", acodec: "none", height: 480, filesize: 2500 }] }));
  assert.equal(withMid["480"].video.url, gv(135)); assert.equal(withMid["480"].video.height, 480);
  const only720 = yt.pickFormats(rawInfo({ formats: rawInfo().formats.filter((f) => f.format_id !== "137") }));
  assert.equal(only720["1080"], null, "a video with no 1080p never shows a second 720p button"); assert.equal(only720["720"].video.url, gv(136));
  assert.equal(yt.pickAudio(rawInfo({ formats: rawInfo().formats.filter((f) => f.format_id !== "140") })), null, "no M4A track -> no audio button");
  const onlyEvil = yt.pickFormats(rawInfo({ formats: rawInfo().formats.filter((f) => f.format_id === "evil" || f.format_id === "hls") }));
  assert.equal(onlyEvil["360"], null); assert.equal(onlyEvil["720"], null); assert.equal(onlyEvil["1080"], null); assert.equal(yt.pickAudio(rawInfo({ formats: rawInfo().formats.filter((f) => f.format_id === "evil") })), null);
  const short = yt.pickFormats({ formats: [
    { url: gv(1), protocol: "https", ext: "mp4", vcodec: "avc1", acodec: "mp4a.40.2", width: 360, height: 640 },
    { url: gv(2), protocol: "https", ext: "mp4", vcodec: "avc1", acodec: "none", width: 720, height: 1280 },
    { url: gv(3), protocol: "https", ext: "mp4", vcodec: "avc1", acodec: "none", width: 1080, height: 1920 },
    { url: gv(4), protocol: "https", ext: "m4a", vcodec: "none", acodec: "mp4a.40.2" }] });
  assert.equal(short["360"].video.height, 360, "vertical Short labelled by its short side"); assert.equal(short["720"].video.url, gv(2), "720p HD offered for Shorts, never 720x1280 labelled 1280p"); assert.equal(short["1080"].video.url, gv(3), "1080x1920 Short is labelled 1080p");
  const noHd = yt.pickFormats(rawInfo({ formats: rawInfo().formats.filter((f) => f.format_id === "18") }));
  assert.equal(noHd["720"], null); assert.equal(noHd["1080"], null); assert.ok(noHd["360"]);
});
await ok("youtube: bot checks, unavailable, live and long videos give clear messages", async () => {
  const run = (code, stdout, stderr = "") => async () => ({ code, stdout, stderr });
  assert.equal((await yt.getYouTubeInfo("bbbbbbbbbbb", run(1, "", "ERROR: [youtube] x: Sign in to confirm you’re not a bot"))).reason, yt.BOT_CHECK);
  assert.equal((await yt.getYouTubeInfo("ccccccccccc", run(1, "", "ERROR: [youtube] x: Video unavailable. This video is private"))).reason, yt.UNAVAILABLE);
  assert.equal((await yt.getYouTubeInfo("ddddddddddd", run(0, JSON.stringify(rawInfo({ is_live: true }))))).reason, yt.LIVE);
  assert.equal((await yt.getYouTubeInfo("eeeeeeeeeee", run(0, JSON.stringify(rawInfo({ duration: 4000 }))))).reason, yt.TOO_LONG);
  assert.equal((await yt.getYouTubeInfo("fffffffffff", run(0, JSON.stringify(rawInfo({ formats: [] }))))).reason, yt.NO_FORMAT);
  assert.equal((await yt.getYouTubeInfo("ggggggggggg", run(null, "", "timed out"))).reason, yt.TEMPORARY);
  const good = await yt.getYouTubeInfo("hhhhhhhhhhh", run(0, JSON.stringify(rawInfo())));
  assert.equal(good.ok, true); assert.equal(good.info.title, "Test <b>video</b>"); assert.ok(good.info.best["720"]);
  assert.equal((await yt.getYouTubeInfo("bad id!", run(0, "{}"))).ok, false, "invalid IDs never reach yt-dlp");
});

// ---- Public download services (TikTok, Instagram, YouTube): fake answers, no network ----
const cb = L("lib/social/cobalt.js"), tw = L("lib/social/tikwm.js"), igm = L("lib/social/instagram.js"), svc = L("lib/social/services.js"), xt = L("lib/social/twitter.js");
const jsonRes = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
await ok("cobalt: tries instances in order, skips broken ones, returns tunnel/redirect/picker links", async () => {
  const seen = [];
  const f = (answers) => async (inst, init) => { seen.push(inst); const a = answers[inst]; if (a instanceof Error) throw a; return jsonRes(a, a.status === "error" ? 400 : 200); };
  const inst = ["https://a/", "https://b/", "https://c/"];
  let r = await cb.cobalt("https://www.tiktok.com/@x/video/1", "720", f({ "https://a/": new Error("down"), "https://b/": { status: "error", error: { code: "error.api.fetch.empty" } }, "https://c/": { status: "tunnel", url: "https://c/tunnel?id=1", filename: "x.mp4" } }), inst, async () => {});
  assert.deepEqual(seen, ["https://a/", "https://a/", "https://a/", "https://b/", "https://c/"], "a network error is retried twice on the same instance, then the next instance is tried"); assert.equal(r.ok, true); assert.equal(r.kind, "tunnel"); assert.equal(r.url, "https://c/tunnel?id=1");
  r = await cb.cobalt("u", "720", f({ "https://a/": { status: "redirect", url: "https://scontent.cdninstagram.com/v.mp4" } }), inst); assert.equal(r.kind, "redirect");
  r = await cb.cobalt("u", "720", f({ "https://a/": { status: "picker", picker: [{ type: "photo", url: "https://p/1.jpg" }, { type: "video", url: "https://p/2.mp4" }] } }), inst); assert.equal(r.url, "https://p/2.mp4");
  r = await cb.cobalt("u", "720", f({ "https://a/": { status: "tunnel", url: "http://insecure/x" }, "https://b/": { status: "tunnel", url: "javascript:alert(1)" }, "https://c/": { status: "error", error: { code: "error.api.content.video.private" } } }), inst);
  assert.equal(r.ok, false); assert.equal(r.gone, true, "non-https links are never returned; a private video is reported as gone");
  r = await cb.cobalt("u", "720", f({ "https://a/": new Error("x"), "https://b/": new Error("x"), "https://c/": new Error("x") }), inst, async () => {}); assert.deepEqual(r, { ok: false, gone: false });
  let body; await cb.cobalt("https://youtu.be/x", "360", async (i, init) => { body = JSON.parse(init.body); return jsonRes({ status: "tunnel", url: "https://t/1" }); }, ["https://a/"]);
  assert.equal(body.videoQuality, "360"); assert.equal(body.youtubeVideoCodec, "h264", "H.264 so files play everywhere");
  await cb.cobalt("https://youtu.be/x", "audio", async (i, init) => { body = JSON.parse(init.body); return jsonRes({ status: "tunnel", url: "https://t/2" }); }, ["https://a/"]);
  assert.equal(body.downloadMode, "audio"); assert.equal(body.audioFormat, "mp3"); assert.equal(body.videoQuality, undefined, "no video quality is sent for audio-only");
});
await ok("tikwm: HD/SD links only on TikTok/tikwm hosts; slideshows and errors fall through", async () => {
  const fx = (b) => async () => jsonRes(b);
  let r = await tw.tikwm("u", fx({ code: 0, data: { title: "Frogs", play: "https://v19.tiktokcdn-us.com/a/sd.mp4", hdplay: "/video/media/hdplay/1.mp4", size: 100, hd_size: 200, author: { nickname: "TikTok" }, origin_cover: "https://p16.tiktokcdn-us.com/c.jpg" } }));
  assert.equal(r.ok, true); assert.equal(r.video.hd, "https://www.tikwm.com/video/media/hdplay/1.mp4"); assert.equal(r.video.sd, "https://v19.tiktokcdn-us.com/a/sd.mp4"); assert.equal(r.video.hdSize, 200); assert.equal(r.video.author, "TikTok");
  r = await tw.tikwm("u", fx({ code: 0, data: { play: "https://evil.example/x.mp4" } })); assert.equal(r.ok, false, "unknown hosts are refused");
  r = await tw.tikwm("u", fx({ code: 0, data: { images: ["https://p16.tiktokcdn.com/1.jpg"], play: "https://v16.tiktokcdn.com/m.mp3" } })); assert.equal(r.ok, false, "photo slideshows are not videos");
  r = await tw.tikwm("u", fx({ code: -1, msg: "Url parsing is failed! Please check url." })); assert.deepEqual(r, { ok: false, gone: true });
  r = await tw.tikwm("u", async () => { throw new Error("down"); }); assert.deepEqual(r, { ok: false, gone: false });
});
await ok("instagram embed parser: contextJSON, shortcode_media, carousel, CDN-only links", async () => {
  const media = { is_video: true, video_url: "https://scontent.cdninstagram.com/v/r.mp4", display_url: "https://scontent.cdninstagram.com/t.jpg", owner: { username: "nasa" }, edge_media_to_caption: { edges: [{ node: { text: "Launch\nday" } }] } };
  const html1 = `<script>x({"contextJSON":${JSON.stringify(JSON.stringify({ gql_data: { shortcode_media: media } }))}})</script>`;
  const v = igm.videoFromMedia(igm.extractMedia(html1)); assert.equal(v.url, media.video_url); assert.equal(v.title, "Launch day"); assert.equal(v.author, "@nasa");
  const html2 = `<script>{"x":1,"shortcode_media":${JSON.stringify({ is_video: false, edge_sidecar_to_children: { edges: [{ node: { is_video: false } }, { node: { is_video: true, video_url: "https://x.fbcdn.net/2.mp4" } }] } })},"y":"}"}</script>`;
  assert.equal(igm.videoFromMedia(igm.extractMedia(html2)).url, "https://x.fbcdn.net/2.mp4");
  assert.equal(igm.videoFromMedia({ is_video: true, video_url: "https://evil.example/v.mp4" }), null);
  assert.equal(igm.extractMedia("<html>login</html>"), null);
  assert.equal(await igm.instagramEmbedVideo("reel", "abc", async () => new Response("<html>Log in</html>")), null);
});
await ok("services: TikTok races tikwm and Cobalt; Instagram falls back to the embed page; YouTube links go through /api/media", async () => {
  const base = "https://site.example/api/resolve";
  const never = () => new Promise(() => {});
  const tk = { ok: true, video: { title: "T", author: "a", thumbnail: null, hd: "https://h/1.mp4", sd: "https://s/1.mp4", hdSize: 2, sdSize: 1 } };
  let r = await svc.resolveTikTok("https://www.tiktok.com/@a/video/1", base, { tikwm: async () => tk, cobalt: never, instagram: never });
  assert.deepEqual(r.download.options.map((o) => o.label), ["HD", "SD"], "tikwm wins without waiting for Cobalt");
  r = await svc.resolveTikTok("https://www.tiktok.com/@a/video/1", base, { tikwm: async () => ({ ok: false, gone: false }), cobalt: async () => ({ ok: true, kind: "tunnel", url: "https://c/t", filename: null }), instagram: never });
  const link = new URL(r.download.options[0].url); assert.equal(link.origin + link.pathname, "https://site.example/api/media"); assert.equal(link.searchParams.get("s"), "tiktok-downloader"); assert.equal(link.searchParams.get("q"), "max");
  r = await svc.resolveTikTok("u", base, { tikwm: async () => ({ ok: false, gone: true }), cobalt: async () => ({ ok: false, gone: false }), instagram: never }); assert.deepEqual(r, { ok: false, gone: true });
  r = await svc.resolveInstagram("https://www.instagram.com/reel/abc/", { kind: "reel", code: "abc" }, base, { tikwm: never, cobalt: async () => ({ ok: true, kind: "redirect", url: "https://scontent.cdninstagram.com/v.mp4", filename: null }), instagram: never });
  assert.equal(r.download.options[0].url, "https://scontent.cdninstagram.com/v.mp4", "long-lived platform links are used directly");
  r = await svc.resolveInstagram("https://www.instagram.com/reel/abc/", { kind: "reel", code: "abc" }, base, { tikwm: never, cobalt: async () => ({ ok: false, gone: false }), instagram: async () => ({ url: "https://scontent.cdninstagram.com/e.mp4", title: "E", author: "@e", thumbnail: null }) });
  assert.equal(r.download.options[0].url, "https://scontent.cdninstagram.com/e.mp4"); assert.equal(r.author, "@e");
  r = await svc.resolveYouTubeService("dQw4w9WgXcQ", base, { tikwm: never, instagram: never, cobalt: async () => ({ ok: true, kind: "tunnel", url: "https://c/t", filename: null }) });
  assert.deepEqual(r.download.options.map((o) => [o.label, new URL(o.url).searchParams.get("q"), new URL(o.url).searchParams.get("u")]), [["1080p", "1080", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"], ["720p", "720", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"], ["480p", "480", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"], ["360p", "360", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"], ["Audio", "audio", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"]]);
  assert.deepEqual(r.download.options.map((o) => o.format), ["MP4", "MP4", "MP4", "MP4", "MP3"]);
  for (const q of ["1080", "720", "480", "360", "audio"]) assert.ok(svc.MEDIA_QUALITIES.includes(q), `/api/media accepts q=${q}`);
});
// ---- X (Twitter): public embed data, post IDs, CDN-only links, Cobalt fallback ----
const tweet = (over = {}) => ({ text: "Look at this https://t.co/abc123 launch", user: { screen_name: "nasa" }, mediaDetails: [{ type: "video", media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/t.jpg", video_info: { variants: [
  { content_type: "application/x-mpegURL", url: "https://video.twimg.com/ext_tw_video/1/pu/pl/x.m3u8" },
  { content_type: "video/mp4", bitrate: 832000, url: "https://video.twimg.com/ext_tw_video/1/pu/vid/avc1/640x360/a.mp4" },
  { content_type: "video/mp4", bitrate: 2176000, url: "https://video.twimg.com/ext_tw_video/1/pu/vid/avc1/1280x720/b.mp4" },
  { content_type: "video/mp4", bitrate: 256000, url: "https://video.twimg.com/ext_tw_video/1/pu/vid/avc1/480x270/c.mp4" },
  { content_type: "video/mp4", bitrate: 9999999, url: "https://evil.example/vid/1920x1080/d.mp4" }] } }], ...over });
await ok("twitter: post IDs come from status links only", () => {
  for (const [u, id] of [["https://x.com/nasa/status/1500000000000000001?s=20", "1500000000000000001"], ["https://twitter.com/i/status/1500000000000000001", "1500000000000000001"], ["https://mobile.twitter.com/a/status/123456/video/1", "123456"], ["https://x.com/i/web/status/1500000000000000001", "1500000000000000001"]]) assert.equal(twitterId(new URL(u)), id, u);
  for (const u of ["https://x.com/nasa", "https://x.com/search?q=a", "https://x.com/a/status/abc", "https://x.com/a/status/12"]) assert.equal(twitterId(new URL(u)), null, u);
  assert.equal(xt.syndicationToken("1500000000000000001"), ((1500000000000000001 / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, ""));
});
await ok("twitter: mp4 variants sorted best first, labelled by height, X CDN hosts only, playlists skipped", async () => {
  let asked;
  const r = await xt.twitterVideo("1500000000000000001", async (u) => { asked = u; return jsonRes(tweet()); });
  assert.equal(r.ok, true); assert.ok(asked.startsWith("https://cdn.syndication.twimg.com/tweet-result?id=1500000000000000001&lang=en&token="));
  assert.deepEqual(r.video.options.map((o) => o.label), ["720p", "360p", "270p"], "evil.example and the m3u8 playlist are dropped");
  assert.ok(r.video.options.every((o) => new URL(o.url).hostname === "video.twimg.com" && o.format === "MP4"));
  assert.equal(r.video.title, "Look at this launch"); assert.equal(r.video.author, "@nasa"); assert.equal(r.video.thumbnail, "https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/t.jpg");
  const gif = await xt.twitterVideo("1500000000000000002", async () => jsonRes(tweet({ mediaDetails: [{ type: "animated_gif", video_info: { variants: [{ content_type: "video/mp4", bitrate: 0, url: "https://video.twimg.com/tweet_video/g.mp4" }] } }] })));
  assert.deepEqual(gif.video.options.map((o) => o.label), ["Best quality"]);
});
await ok("twitter: removed, private and photo-only posts are 'gone'; outages are not", async () => {
  assert.deepEqual(await xt.twitterVideo("1500000000000000003", async () => new Response("", { status: 404 })), { ok: false, gone: true });
  assert.deepEqual(await xt.twitterVideo("1500000000000000003", async () => jsonRes({ __typename: "TweetTombstone" })), { ok: false, gone: true });
  assert.deepEqual(await xt.twitterVideo("1500000000000000003", async () => jsonRes(tweet({ mediaDetails: [{ type: "photo", media_url_https: "https://pbs.twimg.com/media/p.jpg" }] }))), { ok: false, gone: true });
  assert.deepEqual(await xt.twitterVideo("1500000000000000003", async () => new Response("busy", { status: 503 })), { ok: false, gone: false });
  assert.deepEqual(await xt.twitterVideo("1500000000000000003", async () => { throw new Error("down"); }), { ok: false, gone: false });
  assert.deepEqual(await xt.twitterVideo("not-an-id", async () => { throw new Error("must not be called"); }), { ok: false, gone: false });
});
await ok("services: X uses the public embed data first, falls back to Cobalt via /api/media, and reports gone posts", async () => {
  const base = "https://site.example/api/resolve"; const never = () => new Promise(() => {});
  const okTw = async () => ({ ok: true, video: { title: "T", author: "@a", thumbnail: null, options: [{ label: "720p", url: "https://video.twimg.com/v.mp4", size: null, format: "MP4" }] } });
  let r = await svc.resolveTwitter("https://x.com/a/status/1500000000000000001", "1500000000000000001", base, { tikwm: never, instagram: never, cobalt: never, twitter: okTw });
  assert.equal(r.download.options[0].url, "https://video.twimg.com/v.mp4"); assert.equal(r.author, "@a");
  r = await svc.resolveTwitter("https://x.com/a/status/1500000000000000001", "1500000000000000001", base, { tikwm: never, instagram: never, twitter: async () => ({ ok: false, gone: false }), cobalt: async () => ({ ok: true, kind: "tunnel", url: "https://c/t", filename: null }) });
  const link = new URL(r.download.options[0].url); assert.equal(link.origin + link.pathname, "https://site.example/api/media"); assert.equal(link.searchParams.get("s"), "twitter-downloader");
  r = await svc.resolveTwitter("https://x.com/a/status/1500000000000000001", "1500000000000000001", base, { tikwm: never, instagram: never, twitter: async () => ({ ok: false, gone: true }), cobalt: async () => ({ ok: false, gone: false }) });
  assert.deepEqual(r, { ok: false, gone: true });
  r = await svc.resolveTwitter("https://x.com/nasa", null, base, { tikwm: never, instagram: never, cobalt: async () => { throw new Error("no request for a profile link"); } });
  assert.deepEqual(r, { ok: false, gone: false });
  assert.ok(svc.MEDIA_SLUGS.includes("twitter-downloader"));
});
await ok("downloadMedia: assumes the given type only when the server sends none", async () => {
  const saved = []; const oldFetch = globalThis.fetch, oldDoc = globalThis.document, oldURL = { c: URL.createObjectURL, r: URL.revokeObjectURL };
  globalThis.document = { createElement: () => ({ click() { saved.push(this.download); }, remove() {} }), body: { appendChild() {} } };
  URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => {};
  try {
    globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "" } });
    await downloadMedia("https://c.example/t", "Clip HD", "video/mp4"); assert.equal(saved.pop(), "Clip HD.mp4");
    globalThis.fetch = async () => new Response("<html>", { headers: { "content-type": "text/html" } });
    await assert.rejects(() => downloadMedia("https://c.example/t", "Clip", "video/mp4"), (e) => e.reason === "type", "an HTML error page is never saved as a video");
  } finally { globalThis.fetch = oldFetch; globalThis.document = oldDoc; URL.createObjectURL = oldURL.c; URL.revokeObjectURL = oldURL.r; }
});

await ok("cobalt retries: 429/5xx and network hiccups are retried with backoff; 4xx answers and timeouts are not", async () => {
  const waits = []; const wait = async (ms) => { waits.push(ms); };
  let calls = 0;
  let r = await cb.cobalt("u", "720", async () => { calls++; return calls < 3 ? new Response("busy", { status: calls === 1 ? 503 : 429 }) : jsonRes({ status: "tunnel", url: "https://a/t" }); }, ["https://a/"], wait);
  assert.equal(r.ok, true); assert.equal(calls, 3); assert.deepEqual(waits, [400, 880]);
  calls = 0; waits.length = 0;
  r = await cb.cobalt("u", "720", async () => { calls++; return jsonRes({ status: "error", error: { code: "error.api.content.video.unavailable" } }, 400); }, ["https://a/"], wait);
  assert.equal(calls, 1, "a definitive 4xx is not retried"); assert.deepEqual(r, { ok: false, gone: true });
  calls = 0;
  r = await cb.cobalt("u", "720", async () => { calls++; const e = new Error("timed out"); e.name = "TimeoutError"; throw e; }, ["https://a/", "https://b/"], wait);
  assert.equal(calls, 2, "a timeout moves on to the next instance instead of retrying"); assert.equal(r.ok, false);
  calls = 0;
  r = await cb.cobalt("u", "720", async () => { calls++; return new Response("down", { status: 502 }); }, ["https://a/"], wait);
  assert.equal(calls, 3, "gives up after 2 retries"); assert.equal(r.ok, false);
});
await ok("tiktok HD format check: HEVC puts the H.264 file first; H.264 or unknown keeps HD first", async () => {
  const box = (tag) => { const b = new Uint8Array(300); b.set([...tag].map((c) => c.charCodeAt(0)), 200); return b; };
  assert.equal(tw.codecOf(box("hvc1")), "hevc"); assert.equal(tw.codecOf(box("hev1")), "hevc"); assert.equal(tw.codecOf(box("avc1")), "h264"); assert.equal(tw.codecOf(new Uint8Array(50)), "unknown");
  let hdr;
  assert.equal(await tw.videoCodec("https://www.tikwm.com/video/media/hdplay/1.mp4", async (u, init) => { hdr = init.headers; return new Response(box("hvc1"), { status: 206 }); }), "hevc");
  assert.equal(hdr.Range, "bytes=0-65535"); assert.equal(hdr.Referer, "https://www.tikwm.com/");
  assert.equal(await tw.videoCodec("https://v16.tiktokcdn.com/x.mp4", async () => new Response("no", { status: 403 })), "unknown");
  assert.equal(await tw.videoCodec("https://v16.tiktokcdn.com/x.mp4", async () => { throw new Error("down"); }), "unknown");
  const big = new Uint8Array(200000); big.set([104, 118, 99, 49], 150000);
  assert.equal(await tw.videoCodec("https://v16.tiktokcdn.com/x.mp4", async () => new Response(big)), "unknown", "never reads past 64 KB, even if Range is ignored");
  const tk = { ok: true, video: { title: "T", author: null, thumbnail: null, hd: "https://h/1.mp4", sd: "https://s/1.mp4", hdSize: 2, sdSize: 1 } };
  const never = () => new Promise(() => {});
  const labels = async (codec) => (await svc.resolveTikTok("u", "https://site.example/", { tikwm: async () => tk, cobalt: never, instagram: never, codec: async () => codec })).download.options.map((o) => `${o.label}=${o.url}`);
  assert.deepEqual(await labels("hevc"), ["SD (plays everywhere)=https://s/1.mp4", "HD (HEVC, newer devices)=https://h/1.mp4"]);
  assert.deepEqual(await labels("h264"), ["HD=https://h/1.mp4", "SD=https://s/1.mp4"]);
  assert.deepEqual(await labels("unknown"), ["HD=https://h/1.mp4", "SD=https://s/1.mp4"]);
});
await ok("generic: Pinterest, Vimeo, Dailymotion, Reddit use Cobalt; Threads and LinkedIn read the public page first", async () => {
  const pm = L("lib/social/pagemeta.js"); const svc = L("lib/social/services.js");
  const li = pm.parseVideoMeta(`<meta property="og:title" content="Demo &amp; post"><video data-sources="[{&quot;src&quot;:&quot;https://dms.licdn.com/v/1.mp4&quot;,&quot;type&quot;:&quot;video/mp4&quot;}]"></video><meta property="og:video" content="https://evil.example/x.mp4">`, "linkedin");
  assert.deepEqual(li.options.map((o) => o.url), ["https://dms.licdn.com/v/1.mp4"]); assert.equal(li.title, "Demo & post"); assert.equal(li.options[0].direct, true);
  const th = pm.parseVideoMeta(`<script>{"video_versions":[{"type":101,"url":"https:\\/\\/scontent.cdninstagram.com\\/a.mp4?x=1\\u0026y=2"}]}</script>`, "threads");
  assert.equal(th.options[0].url, "https://scontent.cdninstagram.com/a.mp4?x=1&y=2");
  assert.equal(pm.parseVideoMeta("<html>login</html>", "threads"), null);
  const never = () => Promise.reject(new Error("unused")); const base = "https://site.example/";
  const c = { ok: true, url: "https://tunnel.example/f", filename: "v.mp4", kind: "tunnel" };
  const v = await svc.resolveGeneric("vimeo-downloader", new URL("https://vimeo.com/123"), base, { cobalt: async () => c, tikwm: never, instagram: never });
  assert.deepEqual(v.download.options.map((o) => o.label), ["Best quality", "720p", "480p", "Audio"]);
  assert.ok(v.download.options.every((o) => o.url.startsWith("https://site.example/api/media?s=vimeo-downloader")));
  const pin = await svc.resolveGeneric("pinterest-downloader", new URL("https://pin.it/abc"), base, { cobalt: async () => c, tikwm: never, instagram: never });
  assert.deepEqual(pin.download.options.map((o) => o.label), ["Original quality"]);
  const gone = await svc.resolveGeneric("reddit-downloader", new URL("https://www.reddit.com/r/a/comments/1/x/"), base, { cobalt: async () => ({ ok: false, gone: true }), tikwm: never, instagram: never });
  assert.deepEqual(gone, { ok: false, gone: true });
  const meta = { ok: true, video: { title: "T", thumbnail: null, options: [{ label: "Video", url: "https://dms.licdn.com/v/1.mp4", size: null, format: "MP4", direct: true }] } };
  const lk = await svc.resolveGeneric("linkedin-downloader", new URL("https://www.linkedin.com/posts/x"), base, { cobalt: never, tikwm: never, instagram: never, meta: async () => meta });
  assert.equal(lk.download.options[0].url, "https://dms.licdn.com/v/1.mp4");
  for (const [slug, u] of [["pinterest-downloader", "https://pin.it/x"], ["pinterest-downloader", "https://www.pinterest.co.uk/pin/1/"], ["reddit-downloader", "https://redd.it/abc"], ["threads-downloader", "https://www.threads.com/@a/post/b"], ["linkedin-downloader", "https://lnkd.in/x"]]) assert.ok(L("lib/adapters.js").validateUrl(slug, u), u);
});
console.log(`\n${n} test groups passed${process.exitCode ? ", SOME FAILED" : ""}`);
