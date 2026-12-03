// CSP is Report-Only first: open the site and check the browser console for violations, then rename the header to Content-Security-Policy.
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://pagead2.googlesyndication.com https://www.googletagmanager.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.twimg.com https://*.fbcdn.net https://*.cdninstagram.com https://*.tiktokcdn.com https://*.tiktokcdn-us.com https://*.tiktokcdn-eu.com https://www.tikwm.com https://co.otomir23.me https://*.otomir23.me https://rue-cobalt.xenon.zone https://*.xenon.zone https://cobaltapi.cjs.nz https://*.cjs.nz https://*.supabase.co https://*.google-analytics.com https://pagead2.googlesyndication.com; frame-src https://platform.twitter.com https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.tiktok.com https://www.instagram.com https://googleads.g.doubleclick.net https://*.googlesyndication.com; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
const headers = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];
// The yt-dlp and FFmpeg binaries (fetched at build time into ./bin) are attached only to the two YouTube routes.
const youtubeTools = ["./bin/yt-dlp", "./bin/ffmpeg"];
const youtubeCheck = ["./bin/yt-dlp"];
export default { experimental: { serverComponentsExternalPackages: ["mammoth"], outputFileTracingIncludes: { "/api/youtube/resolve": youtubeCheck, "/api/youtube/file": youtubeTools } }, async headers() { return [{ source: "/:path*", headers }]; } };
