-- Compressors: registers the four tools so they appear in Admin > Tool Management (on/off, maintenance message, usage counts).
-- Run after 0001-0009. Does not change or remove anything from earlier migrations; safe to run twice.
insert into public.tools(slug, name, sort_order, description) values
 ('video-compressor', 'Video Compressor', 14, 'Compress videos in your browser for WhatsApp, email or a size you choose.'),
 ('image-compressor', 'Image Compressor', 15, 'Compress JPG, PNG and WebP images in your browser.'),
 ('pdf-compressor', 'PDF Compressor', 16, 'Reduce PDF size in your browser with safe, balanced or strong modes.'),
 ('file-compressor', 'File Compressor', 17, 'Create ZIP or GZIP files in your browser.')
on conflict (slug) do nothing;

-- Keep the new addresses from being claimed by a CMS page.
alter table public.pages drop constraint if exists pages_slug_reserved;
alter table public.pages add constraint pages_slug_reserved check (slug not in
 ('admin','api','blog','signin','signup','contact','unsubscribe','sitemap','robots','sitemap.xml','robots.txt',
  'youtube-downloader','facebook-downloader','instagram-downloader','tiktok-downloader','twitter-downloader','pinterest-downloader',
  'vimeo-downloader','dailymotion-downloader','reddit-downloader','threads-downloader','linkedin-downloader','video-to-mp3','authorized-video-downloader',
  'compressors','video-compressor','image-compressor','pdf-compressor','file-compressor'));
