# VideoDownloaderZ (Next.js + Supabase)

Setup: see `SETUP.md` (database, first admin) and `DEPLOYMENT.md` (Vercel, env vars, acceptance checklist).

## What is in the project
- Public site: landing page, 12 tool pages, blog, contact form, CMS pages, sitemap/robots, optional ad slots, optional public sign-up.
- Platform "downloaders" validate the link, show a public preview where the platform allows it, and point to official alternatives. They do not download files. Video to MP3 runs in the visitor's browser (FFmpeg.wasm, 300 MB limit).
- Admin panel (`/admin`): dashboard, content, blog, SEO, **Tool Management**, users, messages, analytics, ads, media, pages, roles (read-only), site settings, activity logs, profile.
- Supabase: schema, RLS and triggers in `supabase/migrations/0001`-`0007`; checks in `supabase/tests/`.

## Tool Management
- Admin, Tool Management: per-tool Enable/Disable and an optional maintenance message. Status lives in `public.tools`, so it survives deployments and applies immediately.
- A disabled tool keeps its page; visitors see "This tool is temporarily unavailable. Please try again later." (plus your message) and no action buttons. `lib/toolStatus.ts` is the one place that decides; `/api/resolve` and `/api/tools/access` call it before doing any work and answer 503 when the tool is off.
- Every status change is logged by a database trigger (admin id + time). Tests: `supabase/tests/tool_status_checks.sql`.
- Video to MP3 converts in the browser. The server gate stops it from starting, but code already running in a visitor's browser cannot be forced to stop.

## Operations
- Rate limiting: set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for a limit shared across servers. Without them it uses a per-instance counter (fine locally, weak on Vercel).
- Analytics: `vercel.json` runs `/api/cron/daily-stats` daily to fill `daily_stats`. Set `CRON_SECRET` in Vercel. Without it the dashboard's daily figures stay empty.
- Contact replies use `mailto:` unless `RESEND_API_KEY` and `RESEND_FROM` are set. There is no newsletter.
- About, Privacy, Terms, Copyright and DMCA are seeded as DRAFTS. Migration 0008 fills them with fuller starter text (only for pages you have not edited). Fill in the [bracketed] details, have a lawyer check the legal pages, then publish them in Admin > Pages.
- Content-Security-Policy is in report-only mode. Check the browser console after deploying; when clean, rename the header in `next.config.mjs` to `Content-Security-Policy`.
- Not run by the author: `npm run build`, the SQL migrations and the RLS tests. Treat the first run as testing.
- Starter blog posts: run `supabase/seed/blog_posts.sql` once to publish two example articles (edit or unpublish them in Admin > Blog).

## Facebook Downloader
`/facebook-downloader` downloads **public** Facebook videos and reels as MP4 (HD and SD when available).
- `POST /api/resolve` (slug `facebook-downloader`) reads the public video page (Facebook hosts only, every redirect re-checked, no login or cookies) and returns the HD/SD file links on Facebook's CDN (`*.fbcdn.net`) with their sizes. Logic: `lib/social/facebook.ts`.
- The browser downloads the file straight from Facebook and saves it with the video title as the name (up to 100 MB in memory, otherwise a direct link). Nothing passes through or is stored by VideoDownloaderZ.
- Private, friends-only, group, removed or login-only videos show "can't be downloaded" with Facebook's official options. Tool on/off in Admin > Tool Management still applies.
- YouTube, Instagram and TikTok are unchanged (link check + official options).
- Tests: `npm run test:download` includes offline Facebook parser and fetch tests.

## Authorized Video Downloader (Phase 5)
A real download feature that only uses sources with an official, permitted way to get the file. Run migration `0009_authorized_downloader.sql`.
- **Flow:** paste a link, tick the ownership/authorization confirmation, press Check link. `POST /api/direct/check` identifies the source, checks permission and returns download options. The browser then downloads **straight from the source**. The file never passes through VideoDownloaderZ, Vercel or Supabase, and nothing is cached or stored. The server reads only headers or small metadata documents.
- **Permission status:** `AUTHORIZED` (a Creative Commons or public-domain license is published by the source), `UNVERIFIED` (ownership can't be established; the download button appears only after the visitor's declaration and the result stays marked Unverified), `NOT_SUPPORTED` (no official mechanism, or refused). The checkbox never upgrades a status.
- **Supported sources:** Internet Archive items (official metadata API, license read from the item), Wikimedia Commons files (official API, license shown), and direct links to media files (.mp4, .webm, .mov, .m4v, .ogv, .mkv, .mp3, .m4a, .wav).
- **Not handled by this checker:** YouTube, Facebook, Instagram, TikTok and X links are pointed to their own tools (`/youtube-downloader`, `/facebook-downloader`, `/instagram-downloader`, `/tiktok-downloader`, `/twitter-downloader`). Pinterest, Vimeo, Dailymotion, Reddit, Threads and LinkedIn are not supported here. None offers a public, permitted API for downloading other people's videos, so those links get a clear explanation and the platform's official options. File links copied from their servers (googlevideo, fbcdn, cdninstagram, tiktokcdn, twimg, ...) and streaming playlists (.m3u8, .mpd) are refused. No DRM, login or access control is bypassed.
- **Security:** `lib/net/safeFetch.ts` allows only http/https on ports 80/443, no credentials, blocks private, loopback and link-local addresses (checked at connect time, so DNS tricks fail), re-checks every redirect (max 3), never reads the body, and has a 5 s per-request and 9 s overall limit. Rate limit: 12 checks per minute per IP.
- **Data stored** (`download_requests`): time, anonymous visitor hash, source type, host, a short hash of the link, permission result, whether the declaration was ticked, number of options shown, content type, size, license. Not stored: the file, the full link. Admin > Download Requests shows the last 100.
- **Costs:** no paid APIs. Internet Archive and Wikimedia Commons are free public APIs. Hosting cost per check is a few small requests. Vercel bandwidth for videos: none. Supabase storage: a few bytes per check.
- **Saving with a proper name:** `lib/download-utils.ts` tries to fetch the file in the visitor's own browser and save it with a correct name and extension (up to 100 MB, held in browser memory). If the source doesn't allow cross-site reads, or the file is larger, the button falls back to a plain link and the browser streams it from the source.
- **Limits:** on that fallback a browser may open a player first (use "Save video as..."). Direct links without a media file extension are not supported. Link expiry is detected when the source answers 403/404/410.
- **Tests:** `npm run test:download` (offline logic tests: SSRF guards, source identification, license reading, permission rules). Live checks against archive.org, commons.wikimedia.org and a real MP4 have not been run.
- Add a sentence to your Privacy Policy that the downloader logs the host and a hash of checked links (not the link or the file).

## X (Twitter) Downloader
`/twitter-downloader` downloads **public** X posts that contain a video or GIF as MP4, the same way the Instagram and TikTok tools work.
- `POST /api/resolve` (slug `twitter-downloader`) reads the post ID from the link (`/<user>/status/<id>`, `/i/status/<id>`; twitter.com and x.com), then asks X's public embed data (`cdn.syndication.twimg.com`, the endpoint behind X's own embedded-post widget; no login, cookies or keys) for the post. Logic: `lib/social/twitter.ts`.
- It returns the MP4 variants on X's own video CDN (`*.twimg.com` only), best quality first, labelled by height (720p, 360p...). Playlists (.m3u8) and any other host are ignored. The browser downloads straight from X; nothing passes through or is stored by VideoDownloaderZ.
- If X's embed data has nothing (outage, changed format), the Cobalt services are tried (`lib/social/services.ts`, `resolveTwitter`); the button then goes through `/api/media`, which asks Cobalt for a fresh link at click time.
- Private, protected, removed, age-restricted or text/photo-only posts show "can't be downloaded" and, when the post link is valid, X's official embedded player (`platform.twitter.com`). A link that is not a single post (a profile, search) gets a "copy the post link" message.
- Tool on/off in Admin > Tool Management still applies. CSP (`next.config.mjs`) allows `*.twimg.com` for saving with a proper file name and `platform.twitter.com` for the player.
- Tests: `npm run test:download` includes offline X tests (link parsing, CDN-only links, quality labels, gone/private posts, Cobalt fallback). Live checks against X have not been run: X can change or limit this endpoint at any time.
