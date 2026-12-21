import type { Metadata } from "next";
import { canon } from "@/lib/seo";
// Page text for the Compressors section. Edit the wording here; each page has its own copy.
export type Faq = { q: string; a: string };
export type Section = { h: string; p?: string; ul?: string[]; after?: string };
export type PageContent = { slug: string; title: string; description: string; h1: string; lead: string; intro: string[]; steps: string[]; sections: Section[]; faqs: Faq[]; related: string[] };

export const pages: Record<string, PageContent> = {
  "video-compressor": {
    slug: "video-compressor", title: "Free Online Video Compressor – Reduce Video Size",
    description: "Reduce video size online for WhatsApp, email or a size you choose. Compress MP4, MOV, WebM and MKV in your browser. Free, no sign-up, no upload.",
    h1: "Video Compressor: Reduce Video Size Online",
    lead: "Make a video small enough to send. Pick WhatsApp, email or your own size, and the compressor works out the settings for you.",
    intro: [
      "Phones record large videos, and chat apps and email set limits on what you can send. This video compressor shrinks MP4, MOV, WebM and MKV files so they fit, without installing an app.",
      "Everything happens on your own device. Your video is not uploaded to our servers, so even private clips stay with you.",
    ],
    steps: ["Choose or drop a video file.", "Pick where it is going: WhatsApp, email, a custom size in MB, or set the quality yourself.", "Press Compress video and wait for the progress bar to finish.", "Compare the sizes, watch the preview and download the new MP4."],
    sections: [
      { h: "Compress a video for WhatsApp or email", p: "The size presets aim for a file that fits the limit instead of making you guess a quality setting.", ul: ["WhatsApp: targets 64 MB or less at up to 720p. WhatsApp allows up to 100 MB on fast connections and 64 MB on slower ones, and documents up to 2 GB.", "WhatsApp small: about 16 MB at up to 480p, for slow connections or statuses.", "Email: about 20 MB, under the usual 20 to 25 MB attachment limits of Gmail and Outlook.", "Custom size: type any target in MB."], after: "Platform limits change from time to time, so check the current limit if a send still fails." },
      { h: "How the size target works", p: "The tool reads the length of your video, then sets a video bitrate that should land close to your target. The result is close to the target, not exact. A very long video cannot be made very small without losing quality, so the tool tells you before it starts and suggests a larger size or trimming the video." },
      { h: "Manual quality and resolution", p: "If you do not need a specific size, choose Low, Medium or High quality and, if you like, a lower resolution such as 720p or 480p. Lower resolution and lower quality both reduce size. Results vary with the video: footage with lots of motion shrinks less than a talking head." },
      { h: "Limits and privacy", p: "Videos up to 300 MB are supported because the work is done in your browser's memory. Large files can take several minutes on a phone. The output is always an MP4 (H.264 video, AAC audio), which plays almost everywhere. Subtitle tracks are dropped, and your original file is never changed." },
    ],
    faqs: [
      { q: "Is my video uploaded anywhere?", a: "No. The video is compressed inside your browser and is not sent to our servers. Only an anonymous count of tool use is recorded." },
      { q: "How do I compress a video for WhatsApp?", a: "Choose the WhatsApp option, add your video and press Compress. If the result is still too big, use WhatsApp small, or send the original as a document, which allows up to 2 GB." },
      { q: "Will the quality change?", a: "Yes. Compression removes detail to save space. The size presets pick the best quality that should fit the target, but results vary by video and we cannot guarantee a particular look." },
      { q: "Why is the compressed file not exactly the size I chose?", a: "The size is estimated from the video's length and the encoder can land slightly above or below. If it ends above your target, pick a smaller target and run it again." },
      { q: "Which video formats work?", a: "MP4, MOV, WebM, MKV, AVI, M4V and other common formats that use H.264, HEVC (H.265) or VP9 video. Videos encoded with AV1, which some YouTube downloads and screen recorders produce, cannot be read; export them as MP4 (H.264) first. Damaged or protected files cannot be processed." },
    ],
    related: ["image-compressor", "pdf-compressor", "file-compressor"],
  },
  "image-compressor": {
    slug: "image-compressor", title: "Free Online Image Compressor – Compress JPG, PNG & WebP",
    description: "Compress JPG, PNG and WebP images online. Batch upload, adjustable quality, optional WebP conversion and before and after previews. Free, in your browser.",
    h1: "Image Compressor: Compress JPG, PNG and WebP",
    lead: "Shrink photos and graphics in bulk, compare before and after, and download them one by one or as a ZIP.",
    intro: [
      "Smaller images make web pages load faster and fit into email and forms with size limits. This image compressor reduces JPG, PNG and WebP files while keeping the original width and height by default.",
      "You can add up to 30 images at once. They are processed on your device and are not uploaded to our servers.",
    ],
    steps: ["Add one or more images.", "Set the quality, and choose whether to convert to WebP or resize.", "Press Compress and check the before and after sizes.", "Download single images or everything as a ZIP."],
    sections: [
      { h: "JPG, PNG or WebP: what to choose", ul: ["JPG suits photos. Lower quality gives a smaller file with some loss of detail.", "PNG is lossless and good for screenshots, logos and transparency, but it shrinks little when re-saved. Converting to WebP usually saves much more.", "WebP is usually smaller than JPG or PNG at similar quality and is supported by current browsers. Some older apps and editors cannot open it."] },
      { h: "Quality settings explained", p: "The quality slider controls how much detail is thrown away. Around 70 to 85 percent is a common balance for photos. Go lower for thumbnails, higher for images you will print or edit again. If a compressed result would be larger than the original, the tool keeps the original and tells you." },
      { h: "Keep dimensions, or resize", p: "By default your image keeps its width and height. If you only need a smaller picture for a web page, turn on resizing and set the longest side in pixels. This often saves more than lowering quality." },
      { h: "Metadata and privacy", p: "Re-encoding an image removes metadata such as camera model and GPS location, which is often what you want before sharing. Photos are rotated to their correct orientation. Your original files are not modified." },
    ],
    faqs: [
      { q: "Are my images uploaded?", a: "No. Compression runs in your browser using a background worker, and nothing is sent to our servers." },
      { q: "Can I compress many images at once?", a: "Yes, up to 30 images per batch, each up to 30 MB. You can download them individually or as one ZIP file." },
      { q: "Why did my PNG barely shrink?", a: "PNG is a lossless format, so re-saving it saves little. Convert it to WebP, or resize it, for a much bigger reduction." },
      { q: "Does compressing reduce image quality?", a: "Usually yes, slightly, because JPG and WebP are lossy. Use the before and after preview to check the result before you download." },
      { q: "Why does the tool say WebP is not available?", a: "A few browsers, notably some versions of Safari, cannot create WebP files. Use JPG or keep the original format instead." },
    ],
    related: ["video-compressor", "pdf-compressor", "file-compressor"],
  },
  "pdf-compressor": {
    slug: "pdf-compressor", title: "Free Online PDF Compressor – Reduce PDF Size",
    description: "Reduce PDF file size online with safe optimization, photo recompression or a strong mode. Check sizes before download. Free, private, done in your browser.",
    h1: "PDF Compressor: Reduce PDF Size Online",
    lead: "Make a PDF small enough to email or upload. Choose how much to change, from a lossless clean-up to a strong reduction.",
    intro: [
      "Scanned pages and embedded photos can make a PDF many megabytes, which email and upload forms often reject. This PDF compressor offers three modes so you can trade file size against fidelity.",
      "The PDF is processed in your browser and not uploaded to our servers. Your original stays untouched.",
    ],
    steps: ["Choose or drop a PDF.", "Pick Safe, Balanced or Strong, and a compression level for the last two.", "Press Compress PDF and watch the progress.", "Compare sizes, preview the result and download it."],
    sections: [
      { h: "The three modes", ul: ["Safe: rebuilds the file structure without changing content. Text, images and layout stay exactly as they are. Savings are often small.", "Balanced: re-compresses large embedded photos and leaves text and vectors alone, so text stays selectable and the layout is preserved.", "Strong: turns every page into an image. This gives the smallest file, but text is no longer selectable or searchable, and links, bookmarks and form fields are lost."] },
      { h: "Why some PDFs barely shrink", p: "A PDF made from a word processor with only text is already small, and one that was optimized before has little left to remove. In those cases the tool says so rather than handing you a larger file. Scans and photo-heavy PDFs usually shrink the most." },
      { h: "Password-protected and very large PDFs", p: "Protected PDFs cannot be processed; remove the password first. PDFs up to 100 MB are supported, and Strong mode handles up to 300 pages because every page is drawn in your browser." },
      { h: "Check before you send", p: "Use the side-by-side preview, or open the result in a new tab, and read through the pages that matter. If text looks blurry, use a lower compression level." },
    ],
    faqs: [
      { q: "Will compression change how my PDF looks?", a: "Safe mode does not. Balanced lowers the quality of large photos. Strong turns pages into images, so fine text can look softer. Results vary by document and we cannot promise quality is preserved." },
      { q: "Is my PDF uploaded?", a: "No. It is processed in your browser. Only an anonymous count of tool use is recorded." },
      { q: "Can I compress a PDF to a specific size?", a: "Not exactly. Try Balanced first, then Strong at a higher level if it is still too big. The result depends on the content." },
      { q: "Does Strong mode keep text searchable?", a: "No. Pages become images, so text cannot be selected or searched. Use Balanced if you need to keep text." },
      { q: "Why was my PDF rejected?", a: "It may be password-protected, damaged, over 100 MB, or not a real PDF file. The tool tells you which." },
    ],
    related: ["image-compressor", "video-compressor", "file-compressor"],
  },
  "file-compressor": {
    slug: "file-compressor", title: "Free Online File Compressor – Compress Files Online",
    description: "Compress files into ZIP or GZIP online, re-pack existing ZIPs, and see which formats cannot shrink further. Free, in your browser, no upload.",
    h1: "File Compressor: Create ZIP or GZIP Files Online",
    lead: "Bundle several files into one ZIP, compress a single file with GZIP, or re-pack a ZIP, and find out honestly when there is nothing to gain.",
    intro: [
      "A ZIP file bundles files and shrinks the ones that can be shrunk. Documents, text, spreadsheets, code and raw data often shrink a lot. This file compressor creates ZIP and GZIP files in your browser, with a progress bar and no upload.",
      "Not every file can get smaller. Videos, photos, MP3s and archives are already compressed, so we flag them and point you to the right tool instead of pretending.",
    ],
    steps: ["Add up to 20 files.", "Choose ZIP or GZIP and a compression level.", "Press the button and wait for the progress bar.", "Download the result and check the size comparison."],
    sections: [
      { h: "What can and cannot be compressed", p: "Plain text, CSV, JSON, logs, source code and many documents compress well. Formats that already use compression, such as MP4, JPG, PNG, MP3, PDF, DOCX, XLSX, PPTX, ZIP, RAR and 7z, gain little or nothing. When you add one, the tool warns you and links to the video, image or PDF compressor where relevant." },
      { h: "ZIP or GZIP", ul: ["ZIP can hold many files and opens on every major system.", "GZIP compresses one file and is common for logs and web assets. It does not bundle files."] },
      { h: "Re-compress an existing ZIP", p: "Add a single ZIP and it is unpacked in memory and packed again at the level you pick. This helps when the original used a weak setting. Entries with unsafe paths are skipped, and archives that expand beyond 500 MB are refused." },
      { h: "Formats and limits", p: "Up to 20 files and 200 MB in total can be processed. RAR and 7z are not supported for creating or reading. We never claim every file can shrink; the result screen shows the real before and after sizes." },
    ],
    faqs: [
      { q: "Are my files uploaded?", a: "No. Compression happens in your browser and your files are not sent to our servers." },
      { q: "Why is my ZIP the same size as the original?", a: "The files were already compressed, as videos, photos and archives usually are. ZIP then adds almost nothing. Use the video, image or PDF compressor for those." },
      { q: "Can I compress RAR or 7z files?", a: "No. This tool creates ZIP and GZIP files and can re-pack ZIP files only." },
      { q: "What is the difference between the levels?", a: "Fast finishes sooner, Smallest takes longer and may save a little more. The difference is often small." },
      { q: "Can I add a folder?", a: "Not as a folder. Select the files inside it, or zip the folder on your device first." },
    ],
    related: ["video-compressor", "image-compressor", "pdf-compressor"],
  },
};

export const landing = {
  title: "Free Online File Compressors – Video, Image, PDF & Files",
  description: "Free online compressors for video, images, PDFs and files. Reduce size for WhatsApp or email, right in your browser, with no upload and no sign-up.",
  h1: "Free Online File Compressors",
  lead: "Make videos, images, PDFs and files smaller in your browser. Nothing is uploaded, and your originals are never changed.",
  intro: [
    "Large files are hard to send, slow to upload and quick to fill up storage. These four compressors cover the common cases: a video for WhatsApp, photos for a website, a PDF for an email, or a bundle of files in one ZIP.",
    "They run on your own device using your browser, so private files stay private. Each tool shows the original and compressed size, so you see exactly what you saved before you download.",
  ],
  how: ["Pick the compressor that matches your file.", "Drop the file in and choose a quality or size target.", "Check the before and after sizes and the preview.", "Download the smaller file."],
  choose: [["A video that is too big for WhatsApp or email", "video-compressor"], ["Photos for a website, form or email", "image-compressor"], ["A PDF that is too big to send", "pdf-compressor"], ["Several files in one download, or a ZIP to re-pack", "file-compressor"]] as [string, string][],
  why: [["Private by design", "Files are processed in your browser and are not uploaded to our servers."], ["Honest results", "We show real sizes and tell you when a file cannot shrink further. We never promise a quality outcome."], ["Safe for originals", "Your original file is never changed. You download a separate, smaller copy."], ["Built for sending", "Presets for WhatsApp and email save you from guessing settings."]] as [string, string][],
  faqs: [
    { q: "Are the compressors free?", a: "Yes. They are free and need no account. Each tool has size limits, listed on its page." },
    { q: "Are my files uploaded to your servers?", a: "No. Compression happens in your browser. We only record an anonymous count of how often each tool is used." },
    { q: "Can every file type be compressed?", a: "No. Formats such as MP4, JPG, MP3 and ZIP are already compressed, so a general file compressor saves little. Use the video, image or PDF compressor for those." },
    { q: "Will compression reduce quality?", a: "Often a little, for videos, images and the stronger PDF modes. Each tool lets you check a preview before you download." },
    { q: "Does it work on my phone?", a: "Yes, in a modern mobile browser. Big videos and PDFs can be slow on phones, so close other apps and keep the tab open." },
  ] as Faq[],
};

export const homeCompressors = {
  h2: "All Compressor Tools",
  intro: "Need to make a file smaller before you send or upload it? These free compressors work in your browser, so your files stay on your device. Select a tool below to explore its options.",
  cards: [
    { slug: "video-compressor", desc: "Make a video small enough to send. Choose WhatsApp, email or your own size in MB, and the tool picks the settings for you.", bullets: ["Presets for WhatsApp and email", "Custom size or manual quality", "Before and after sizes shown", "Compressed in your browser"], btn: "Use Video Compressor", rel: "video compressor, compress video for WhatsApp, reduce video size, compress MP4" },
    { slug: "image-compressor", desc: "Compress JPG, PNG and WebP images in batches and compare the result with the original before you download.", bullets: ["Up to 30 images at once", "Optional WebP conversion", "Before and after preview", "Download singly or as a ZIP"], btn: "Use Image Compressor", rel: "image compressor, compress JPG, compress PNG, reduce image size, WebP converter" },
    { slug: "pdf-compressor", desc: "Reduce the size of a PDF with a safe clean-up, smaller embedded photos, or a strong mode for the smallest file.", bullets: ["Safe, Balanced and Strong modes", "Text stays selectable in Safe and Balanced", "Preview before download", "Honest result if it cannot shrink"], btn: "Use PDF Compressor", rel: "PDF compressor, reduce PDF size, compress PDF online, make PDF smaller" },
    { slug: "file-compressor", desc: "Bundle files into a ZIP, compress one file with GZIP, or re-pack an existing ZIP, and see when a format cannot shrink further.", bullets: ["ZIP and GZIP creation", "Re-compress an existing ZIP", "Warns about already-compressed formats", "Progress and size comparison"], btn: "Use File Compressor", rel: "file compressor, create ZIP, GZIP compress, compress files online" },
  ],
};

export const metaFor = (slug: string): Metadata => {
  const c = slug === "compressors" ? landing : pages[slug];
  return { title: c.title, description: c.description, alternates: { canonical: canon(`/${slug}`) }, robots: { index: true, follow: true }, openGraph: { title: c.title, description: c.description, url: canon(`/${slug}`), type: "website" } };
};
export const faqJsonLd = (faqs: Faq[]) => JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }).replace(/</g, "\\u003c");
