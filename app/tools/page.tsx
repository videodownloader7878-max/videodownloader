import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import PageHead from "@/components/PageHead";
import { tools } from "@/lib/tools";

export const metadata: Metadata = {
  title: "All Video Downloader Tools – 13 Free Online Tools │ VideoDownloaderZ",
  description: "Explore VideoDownloaderZ tools for YouTube, Facebook, Instagram, TikTok, X, Pinterest, Vimeo, Reddit and more. Find video downloaders and audio conversion tools.",
  alternates: { canonical: "/tools" },
};

// What each tool really does today (kept in step with lib/adapters.ts, lib/toolContent.ts and the tool components).
type Info = { title: string; blurb: string; features: string[]; keywords: string };
const info: Record<string, Info> = {
  "youtube-downloader": { title: "YouTube Video Downloader", blurb: "Paste the link of a public YouTube video or Short and choose from the available MP4 qualities. Works for content you own or have permission to use.", features: ["Public videos and Shorts up to 30 minutes", "MP4 in 720p or 360p", "Simple link-based workflow", "Runs in your browser"], keywords: "YouTube video downloader, YouTube downloader online, YouTube video link downloader" },
  "facebook-downloader": { title: "Facebook Video Downloader", blurb: "Facebook is full of public clips, reels and educational videos. Check a public video link and choose HD or SD where available.", features: ["Public videos and reels", "HD or SD MP4 where available", "Simple link-based workflow", "Convenient browser access"], keywords: "Facebook video downloader, Facebook video download online, Facebook video link downloader" },
  "instagram-downloader": { title: "Instagram Video Downloader", blurb: "Instagram is home to videos and Reels. Check a public post or Reel link and see what is available for it.", features: ["Public videos and Reels", "Official player shown if a file isn’t available", "Simple link-based workflow", "Mobile-friendly access"], keywords: "Instagram video downloader, Instagram Reels downloader, download Instagram videos online" },
  "tiktok-downloader": { title: "TikTok Video Downloader", blurb: "Check a public TikTok link and see the options available for that video.", features: ["Public TikTok videos", "Official player shown if a file isn’t available", "Simple link-based workflow", "Browser-based access"], keywords: "TikTok video downloader, TikTok downloader online, TikTok video link downloader" },
  "twitter-downloader": { title: "Twitter (X) Video Downloader", blurb: "X, formerly Twitter, lets people share videos in posts. Check a public post link and see what is available for it.", features: ["Public X and Twitter video posts", "Official player shown if a file isn’t available", "Simple link submission", "Easy-to-follow steps"], keywords: "Twitter video downloader, X video downloader, download X videos" },
  "pinterest-downloader": { title: "Pinterest Video Downloader", blurb: "Pinterest is a place for tutorials, ideas and video Pins. Check a public Pin link and choose a quality where one is available.", features: ["Public video Pins", "MP4 where available", "Simple URL submission", "Convenient browser access"], keywords: "Pinterest video downloader, download Pinterest videos, Pinterest downloader online" },
  "vimeo-downloader": { title: "Vimeo Video Downloader", blurb: "Vimeo is widely used for creative work, talks and portfolios. Availability depends on the video’s privacy and permission settings.", features: ["Public Vimeo videos", "MP4 where available", "Easy-to-follow steps", "Browser-friendly interface"], keywords: "Vimeo video downloader, Vimeo downloader online, download Vimeo videos" },
  "dailymotion-downloader": { title: "Dailymotion Video Downloader", blurb: "Dailymotion offers news, sport and entertainment video. Check a public video link and choose a quality where one is available.", features: ["Public Dailymotion videos", "MP4 where available", "Simple URL submission", "Convenient access"], keywords: "Dailymotion video downloader, download Dailymotion videos, Dailymotion downloader online" },
  "reddit-downloader": { title: "Reddit Video Downloader", blurb: "Reddit communities share tutorials, clips and discussions. Check a public post link that contains a video.", features: ["Public Reddit video posts", "MP4 where available", "Simple interface", "Convenient browser access"], keywords: "Reddit video downloader, download Reddit videos, Reddit video link downloader" },
  "threads-downloader": { title: "Threads Video Downloader", blurb: "Threads mixes text, images and video in public conversations. Check a public post link that contains a video.", features: ["Public Threads video posts", "MP4 where available", "Simple URL submission", "Easy-to-follow workflow"], keywords: "Threads video downloader, Threads video download, online Threads downloader" },
  "linkedin-downloader": { title: "LinkedIn Video Downloader", blurb: "LinkedIn carries professional talks and presentations. Availability depends on the post’s visibility and permissions.", features: ["Public LinkedIn video posts", "MP4 where available", "Simple URL submission", "Convenient access"], keywords: "LinkedIn video downloader, LinkedIn video download, online LinkedIn downloader" },
  "video-to-mp3": { title: "Video to MP3 Converter", blurb: "Need just the audio? Convert a video or audio file from your own device to MP3. MP3 works on almost every phone, player and app.", features: ["Converts in your browser", "Your file is never uploaded to our servers", "Files up to 300 MB", "Simple convert-and-download flow"], keywords: "video to MP3 converter, convert video to MP3, MP4 to MP3 converter" },
  "authorized-video-downloader": { title: "Authorized Video Downloader", blurb: "Not every online video can be downloaded or reused. This tool is for media you own or have permission to use, including open-licensed sources.", features: ["Internet Archive and Wikimedia Commons items", "Direct media file links", "Licence shown where the source provides one", "Confirmation of permission required"], keywords: "authorized video downloader, public domain video downloader, legal video downloader" },
};

const guide: [string, string][] = [
  ["YouTube videos", "youtube-downloader"], ["Facebook videos", "facebook-downloader"], ["Instagram videos and Reels", "instagram-downloader"],
  ["TikTok videos", "tiktok-downloader"], ["X and Twitter videos", "twitter-downloader"], ["Pinterest video Pins", "pinterest-downloader"],
  ["Vimeo videos", "vimeo-downloader"], ["Dailymotion videos", "dailymotion-downloader"], ["Reddit videos", "reddit-downloader"],
  ["Threads videos", "threads-downloader"], ["LinkedIn videos", "linkedin-downloader"], ["Audio from your own files", "video-to-mp3"],
  ["Media you own or are licensed to use", "authorized-video-downloader"],
];

const faqs: { q: string; a: string }[] = [
  { q: "What is VideoDownloaderZ?", a: "VideoDownloaderZ is an online collection of video tools: downloaders for popular platforms such as YouTube, Facebook, Instagram, TikTok, X, Pinterest, Vimeo, Reddit and more, plus a Video to MP3 converter and an Authorized Video Downloader." },
  { q: "How many tools are available?", a: "There are 13 dedicated tools: eleven platform tools, a Video to MP3 Converter and an Authorized Video Downloader." },
  { q: "Is VideoDownloaderZ free to use?", a: "Yes. The tools are free and need no account. Individual tools may have limits, such as maximum file size or video length, which are described on each tool page." },
  { q: "Which platforms are supported?", a: "YouTube, Facebook, Instagram, TikTok, Twitter (X), Pinterest, Vimeo, Dailymotion, Reddit, Threads and LinkedIn." },
  { q: "Can I use VideoDownloaderZ on my phone?", a: "Yes. The site works in a modern mobile browser. Exact behaviour can vary by device and by tool." },
  { q: "Do I need to install software?", a: "No. Everything runs in your browser. The Video to MP3 Converter does its work on your own device." },
  { q: "Why is my video link not working?", a: "The link may be incorrect, private, expired, region-restricted or unsupported. Check the URL and make sure the original video is public." },
  { q: "Can I download private videos?", a: "No. Private, login-only and restricted content is not supported, and we never bypass logins or privacy settings." },
  { q: "Does VideoDownloaderZ support Instagram Reels?", a: "Yes. The Instagram tool accepts public Reel and video links. If a file can’t be offered, the video can still be viewed in Instagram’s official player." },
  { q: "Can I convert videos into MP3?", a: "Yes. The Video to MP3 Converter turns a video or audio file from your device into an MP3 in your browser. Files stay on your device and are never uploaded to our servers." },
  { q: "Is it legal to download videos from social media?", a: "It depends on copyright, the permissions you have and the platform’s terms. Only download content you own or have permission to use." },
  { q: "What should I do if a tool does not support my video?", a: "Check that the URL is correct and the original video is public, then read the supported-link notes on that tool’s page. You can also tell us through the Contact page." },
];

const jsonLd = {
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};
const bySlug = (s: string) => tools.find((t) => t.slug === s)!;

export default function AllTools() {
  return (<>
    <Header />
    <main className="wrap toolpage tools-all cx" style={{ maxWidth: 1120 }}>
      <PageHead badge="All Tools" title="All Video Downloader Tools – Explore Online Video Tools in One Place">
        Platform-specific video tools and media utilities, gathered in one place so you can find the right one quickly.
      </PageHead>

      <section className="cx-sec" style={{ maxWidth: 760, margin: "0 auto 24px" }}>
        <p>Looking for the right online video downloader? <strong>VideoDownloaderZ</strong> brings together tools for YouTube, Facebook, Instagram, TikTok and more, along with a video to MP3 converter.</p>
        <p>Choose a tool, paste a link to a public video, and follow the instructions on its page.</p>
      </section>

      <section className="panel" aria-label="All tools">
        <h2>Explore all VideoDownloaderZ tools</h2>
        <div className="grid">{tools.map((t) => (<Link key={t.slug} className="tool" href={`/${t.slug}`}><span className="ic" style={{ background: t.bg }}>{t.glyph}</span><span>{t.name}</span><em>›</em></Link>))}</div>
      </section>

      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        {tools.map((t, i) => { const d = info[t.slug]; return (
          <section className="cx-sec" key={t.slug} id={t.slug}>
            <h2>{i + 1}. {d.title}</h2>
            <p>{d.blurb}</p>
            <ul>{d.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <p><strong>Related searches:</strong> {d.keywords}.</p>
            <p><Link href={`/${t.slug}`}><strong>Open the {t.name} →</strong></Link></p>
          </section>); })}

        <section className="cx-sec">
          <h2>How to choose the right tool</h2>
          <p>Pick the tool by where your video is hosted and what you want to do with it.</p>
          <div className="prose" style={{ maxWidth: "none" }}>
            <table><thead><tr><th>Your requirement</th><th>Recommended tool</th></tr></thead>
              <tbody>{guide.map(([need, slug]) => <tr key={slug}><td>{need}</td><td><Link href={`/${slug}`}>{bySlug(slug).name}</Link></td></tr>)}</tbody></table>
          </div>
        </section>

        <section className="cx-sec">
          <h2>How to use VideoDownloaderZ tools</h2>
          <ol className="cx-steps">
            <li>Select the tool that matches your platform or task.</li>
            <li>Open the original video or post and copy its link. Make sure you have permission to use the content.</li>
            <li>Paste the link into the input box on the tool page.</li>
            <li>Press Check link and let the tool see whether the link is supported.</li>
            <li>If it is, review the options shown and follow the instructions to finish.</li>
          </ol>
        </section>

        <section className="cx-sec">
          <h2>Why use several video tools in one place?</h2>
          <ul>
            <li><strong>Dedicated platform pages:</strong> each platform has its own page with the notes that apply to it.</li>
            <li><strong>Simple navigation:</strong> move between tools without searching unrelated sites.</li>
            <li><strong>Works in your browser:</strong> use a desktop, tablet or phone browser. No install needed.</li>
            <li><strong>More than downloads:</strong> platform tools, audio conversion and authorized downloads sit side by side.</li>
            <li><strong>Clear instructions:</strong> every tool page explains its purpose, supported links and limits.</li>
          </ul>
        </section>

        <section className="cx-sec">
          <h2>Copyright and responsible-use guidelines</h2>
          <p>Before you download or convert any online video, please:</p>
          <ul>
            <li>Make sure you own the content or have the copyright owner’s permission.</li>
            <li>Respect creators’ intellectual property rights.</li>
            <li>Follow the original platform’s terms and conditions.</li>
            <li>Do not try to download private or restricted content.</li>
            <li>Do not bypass DRM, logins or other access restrictions.</li>
            <li>Follow the licence terms for public-domain and openly licensed media.</li>
          </ul>
          <p>A video being available online does not mean it is free to download, share or reuse. You are responsible for making sure your use complies with the law. See our <Link href="/terms">Terms and Conditions</Link> and <Link href="/copyright-policy">Copyright Policy</Link>.</p>
        </section>

        <section className="cx-sec">
          <h2>Frequently asked questions</h2>
          <div className="cx-faq">{faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        </section>

        <section className="cx-sec">
          <h2>Explore more from VideoDownloaderZ</h2>
          <p>Start with the tool that matches your platform. Learn more <Link href="/about">about us</Link>, read our <Link href="/privacy-policy">Privacy Policy</Link>, or <Link href="/contact">get in touch</Link> if something is not working.</p>
        </section>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </main>
    <Footer />
  </>);
}
