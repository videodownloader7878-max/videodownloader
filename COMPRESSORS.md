# Compressors section – notes

New routes: `/compressors`, `/video-compressor`, `/image-compressor`, `/pdf-compressor`, `/file-compressor`.
All compression runs in the visitor's browser (FFmpeg.wasm, canvas in a Web Worker, pdf-lib + pdf.js, fflate). Nothing is uploaded.

## Deploy
1. `npm install` (adds `fflate`, `pdf-lib`, `pdfjs-dist`; `postinstall` now also copies pdf.js into `public/pdfjs`).
2. Run `supabase/migrations/0010_compressors.sql` once in the Supabase SQL editor. It adds the four tools to **Admin > Tool Management** (on/off, maintenance message, usage counts) and reserves their slugs.
3. `npm run build`, deploy.

## Where things live
- `lib/compressors/` registry, limits and presets (WhatsApp / email sizes are in `limits.ts`), page text (`content.ts`).
- `components/compressors/` the four tools, shared UI, image worker.
- Existing files touched (small additions): `components/Header.tsx`, `components/SiteFooter.tsx`, `app/sitemap.ts`, `app/api/tools/access/route.ts`, `app/api/tools/status/route.ts`, `app/admin/actions.ts`, `app/globals.css` (appended `cz-*` block), `package.json`.

## Before enforcing the CSP (currently report-only)
Previews use `blob:` URLs, so add `media-src 'self' blob:` and `blob:` to `frame-src` in `next.config.mjs` before switching the policy to enforcing.
