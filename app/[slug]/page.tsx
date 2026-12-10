import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import ToolClient from "@/components/ToolRunner";
import Mp3Converter from "@/components/Mp3Converter";
import ToolGate from "@/components/ToolGate";
import DirectDownloader from "@/components/DirectDownloader";
import PageHead from "@/components/PageHead";
import Link from "next/link";
import { tools } from "@/lib/tools";
import { toolContent, exploreLinks } from "@/lib/toolContent";
import { adapters } from "@/lib/adapters";
import { EMBED_SLUGS } from "@/lib/embed/providers";
import { GENERIC_SLUGS } from "@/lib/social/services";
import { getSupabase } from "@/lib/supabase";
import { clean } from "@/lib/sanitize";
import AdSlot from "@/components/AdSlot";
import { canon } from "@/lib/seo";
export const revalidate = 60;
export const generateStaticParams = () => tools.map((t) => ({ slug: t.slug }));
type Seo = Record<string, any> | null;
const seoFor = async (scope: string, id: string): Promise<Seo> => {
  const sb = getSupabase();
  return sb ? (await sb.from("seo_settings").select("*").eq("scope", scope).eq("ref_id", id).maybeSingle()).data ?? null : null;
};
// Tool pages: static config + DB overrides. A disabled tool keeps its page; ToolGate swaps the tool for the notice.
const loadTool = cache(async (slug: string) => {
  const tool = tools.find((t) => t.slug === slug);
  if (!tool) return null;
  const sb = getSupabase();
  if (!sb) return { tool, row: null, seo: null as Seo };
  const { data, error } = await sb.from("tools").select("id,name,description,page_content,is_enabled,maintenance_message").eq("slug", slug).maybeSingle();
  // No row (not seeded) or a lookup error: show the built-in page; ToolGate and the API routes check the live status.
  void error;
  return { tool, row: data, seo: data ? await seoFor("tool", data.id) : null };
});
// CMS pages (About, Privacy, custom landing pages): published only.
const loadPage = cache(async (slug: string) => {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("pages").select("id,title,content,updated_at").eq("slug", slug).eq("status", "published").maybeSingle();
  return data ? { page: data, seo: await seoFor("page", data.id) } : null;
});
const robots = (s: Seo) => ({ index: s?.robots_index ?? true, follow: s?.robots_follow ?? true });
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const t = await loadTool(params.slug);
  if (t) {
    const tc = toolContent[t.tool.slug];
    const name = tc?.h1 ?? t.row?.name ?? t.tool.name;
    const description = t.seo?.meta_description ?? tc?.metaDescription ?? t.row?.description ?? (t.tool.slug === "facebook-downloader" ? "Download public Facebook videos and reels in HD or SD as MP4. Free, fast and no sign-up." : t.tool.slug === "youtube-downloader" ? "Download public YouTube videos and Shorts as MP4 in up to 720p. Free, no sign-up." : EMBED_SLUGS[t.tool.slug] ? `Paste a ${adapters[t.tool.slug].platform} link and watch it in ${adapters[t.tool.slug].platform}’s official player. Free, no sign-up.` : (GENERIC_SLUGS as readonly string[]).includes(t.tool.slug) ? `Download public ${adapters[t.tool.slug].platform} videos as MP4. Free, fast and no sign-up.` : `${name}: check a link, see what the platform allows and find official alternatives.`);
    return { title: t.seo?.seo_title ?? tc?.seoTitle ?? `${name} – VideoDownloaderZ`, description, alternates: { canonical: canon(`/${t.tool.slug}`, t.seo?.canonical_url) }, robots: robots(t.seo),
      openGraph: { title: t.seo?.og_title ?? name, description: t.seo?.og_description ?? description, images: t.seo?.og_image ? [t.seo.og_image] : undefined } };
  }
  const p = await loadPage(params.slug);
  if (!p) return {};
  return { title: p.seo?.seo_title ?? `${p.page.title} – VideoDownloaderZ`, description: p.seo?.meta_description ?? undefined, alternates: { canonical: canon(`/${params.slug}`, p.seo?.canonical_url) }, robots: robots(p.seo),
    openGraph: { title: p.seo?.og_title ?? p.page.title, description: p.seo?.og_description ?? undefined, images: p.seo?.og_image ? [p.seo.og_image] : undefined } };
}
export default async function Slug({ params }: { params: { slug: string } }) {
  const t = await loadTool(params.slug);
  if (t) {
    const tc = toolContent[t.tool.slug];
    if (tc) {
      // Pages whose content lives in lib/toolContent.ts (platform pages, Video to MP3 and Authorized Video Downloader).
      const isMp3 = t.tool.slug === "video-to-mp3", isDirect = t.tool.slug === "authorized-video-downloader";
      const platform = isMp3 || isDirect ? "" : adapters[t.tool.slug].platform;
      const paras = (s?: string) => s?.split(/\n{2,}/).map((x, i) => <p key={i}>{x}</p>);
      const rich = (x: string) => { const m = x.match(/^([^:]{2,60}):\s+([\s\S]+)$/); return m ? <><strong>{m[1]}:</strong> {m[2]}</> : x; };
      const explore = tc.explore ?? exploreLinks.filter((l) => l.slug !== t.tool.slug);
      return (<><Header /><main className="wrap toolpage cx cx-tool"><Link href="/tools" className="cx-back">← All tools</Link><PageHead badge={isMp3 ? "Free converter" : isDirect ? "Authorized downloads" : "Free downloader"} title={tc.h1}>{tc.lead}</PageHead>
        <ToolGate slug={t.tool.slug} initial={{ enabled: t.row ? t.row.is_enabled !== false : true, message: t.row?.maintenance_message ?? null }}>
          {isMp3 ? <Mp3Converter /> : isDirect ? <DirectDownloader /> : <ToolClient slug={t.tool.slug} platform={platform} />}
        </ToolGate>
        <AdSlot placement="tool_page" />
        <section className="cx-sec"><h2>Introduction</h2>{paras(tc.intro)}</section>
        <section className="cx-sec"><h2>How to use the {isMp3 ? "converter" : "downloader"}</h2><ol className="cx-steps">{tc.steps.map((x) => <li key={x}>{x}</li>)}</ol></section>
        {tc.sections.map((s) => (<section className="cx-sec" key={s.h}><h2>{s.h}</h2>{paras(s.p)}{s.ul && <ul>{s.ul.map((x) => <li key={x}>{rich(x)}</li>)}</ul>}{paras(s.after)}</section>))}
        <section className="cx-sec"><h2>Frequently asked questions</h2><div className="cx-faq">{tc.faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div></section>
        {(tc.responsible || t.row?.page_content) && <section className="cx-sec">{tc.responsible && <><h2>{tc.responsible.h}</h2><p>{tc.responsible.p}</p></>}
          {t.row?.page_content?.split(/\n{2,}/).map((p: string, i: number) => <p key={i}>{p}</p>)}</section>}
        {tc.closing && <p className="cx-cta"><strong>{tc.closing}</strong></p>}
        <section className="cx-sec"><h2>Explore more video tools</h2><ul className="cx-chips">{explore.map((l) => <li key={l.slug}><Link href={`/${l.slug}`}>{l.label}</Link></li>)}</ul></section>
        <p className="cx-cta">Something not working? <Link href="/contact">Tell us about it</Link>.</p>
      </main><Footer /></>);
    }
    const name = t.row?.name ?? t.tool.name;
    const isMp3 = t.tool.slug === "video-to-mp3", isDirect = t.tool.slug === "authorized-video-downloader", isFb = t.tool.slug === "facebook-downloader", isYt = t.tool.slug === "youtube-downloader", isEmbed = !!EMBED_SLUGS[t.tool.slug], isGen = (GENERIC_SLUGS as readonly string[]).includes(t.tool.slug);
    const desc = t.row?.description ?? (isMp3 ? "Convert your own video or audio files to MP3 right in your browser." : isDirect ? "Download videos you own or are allowed to download, straight from the source to your device." : isFb ? "Download public Facebook videos and reels in HD or SD as MP4, free and without signing up." : isYt ? "Download public YouTube videos and Shorts as MP4 in up to 720p, free and without signing up." : isEmbed || isGen ? `Download public ${adapters[t.tool.slug].platform} videos${t.tool.slug === "instagram-downloader" ? " and reels" : ""} as MP4, free and without signing up.` : `Paste a ${adapters[t.tool.slug].platform} link to check it and see what the platform officially allows.`);
    const platform = isMp3 || isDirect ? "" : adapters[t.tool.slug].platform;
    const steps = isDirect
      ? ["Paste the address of an Internet Archive or Wikimedia Commons item, or a direct link to a media file such as …/video.mp4.", "Tick the confirmation if the file is yours or you have permission, then press Check link.", "If a download is available, choose a format. Your browser downloads it straight from the source."]
      : isMp3
      ? ["Choose a video or audio file from your device.", "Confirm that you own it or have permission, then press Convert to MP3.", "Wait while it is processed in your browser, then download the MP3."]
      : isFb
      ? ["Open the public Facebook video or reel and copy its link (Share → Copy link).", "Paste it in the box and press Check link.", "Choose HD or SD and press Download. The MP4 is saved to your device."]
      : isYt
      ? ["Open the public YouTube video or Short and copy its link (Share → Copy link).", "Paste it in the box and press Check link.", "Choose 720p or 360p and press Download. The MP4 is saved to your device."]
      : isGen
      ? [`Open the public ${platform} video or post and copy its link (Share → Copy link).`, "Paste it in the box and press Check link.", "Choose a quality and press Download. The file is saved to your device."]
      : isEmbed
      ? [`Open the public ${platform} video and copy its link (Share → Copy link).`, "Paste it in the box and press Check link.", `Press Download. The MP4 is saved to your device. If a video can’t be downloaded, you can still watch it in ${platform}’s official player.`]
      : [`Copy the link of a public post or video from ${platform}.`, "Paste it in the box and press Check link.", "Read the result: you’ll see the public preview where the platform provides one, and its official ways to save or share the content."];
    const note = isDirect
      ? "VideoDownloaderZ never stores or relays the file. We only check the link and show what the source offers; the download goes from the source to your device. Downloads are offered when permission can be shown, such as a Creative Commons or public-domain license, or when you confirm you are authorised. YouTube, Facebook, Instagram, TikTok and X offer no official way to download other people’s videos, so their links are not supported and we point you to their official options instead."
      : isFb
      ? "Only public Facebook videos can be downloaded. Private videos, videos shared with friends or groups, and anything that needs a login are not supported, and we never bypass logins or privacy settings. The file goes straight from Facebook to your device; VideoDownloaderZ does not store it. Please download only videos you own or have permission to use, and respect the creator’s rights."
      : isYt
      ? "Only public YouTube videos and Shorts up to 30 minutes can be downloaded. Private, age-restricted, members-only and live videos are not supported, and we never use logins or bypass YouTube’s protections. The file is passed straight to your device and VideoDownloaderZ does not store it. Download only videos you own or have permission to use, and respect the creator’s rights and YouTube’s terms."
      : isMp3
      ? "Your file is converted on your own device and is never uploaded to our servers. Files up to 300 MB are supported, and larger files can take a few minutes depending on your device. Only convert files you own or have permission to use."
      : isGen
      ? `Only public ${platform} videos can be downloaded. Private, removed, age-restricted and login-only posts are not supported, and we never use logins or bypass privacy settings. Files are prepared by free public download services or come straight from ${platform}, and go to your device; VideoDownloaderZ does not store them. Download only videos you own or have permission to use, and respect the creator’s rights and ${platform}’s terms.`
      : isEmbed
      ? `Only public ${platform} videos can be downloaded. Private, removed, age-restricted and region-blocked videos are not supported, and we never use logins or bypass privacy settings. Files are prepared by free public download services and go straight to your device; VideoDownloaderZ does not store them. If a video can’t be downloaded, it is shown in ${platform}’s own player instead, which may set ${platform}’s cookies. Download only videos you own or have permission to use, and respect the creator’s rights and ${platform}’s terms.`
      : `Links are checked on our server and, where ${platform} allows it, a public preview is shown. VideoDownloaderZ does not host or download content from ${platform}. Please respect the creator’s rights and the platform’s terms, and use the official options shown in the result.`;
    return (<><Header /><main className="wrap toolpage cx"><Link href="/tools" className="cx-back">← All tools</Link><PageHead badge={isMp3 ? "Free converter" : isDirect ? "Authorized downloads" : isFb || isYt || isEmbed || isGen ? "Free downloader" : "Free tool"} title={name}>{desc}</PageHead>
      <ToolGate slug={t.tool.slug} initial={{ enabled: t.row ? t.row.is_enabled !== false : true, message: t.row?.maintenance_message ?? null }}>
        {isMp3 ? <Mp3Converter /> : isDirect ? <DirectDownloader /> : <ToolClient slug={t.tool.slug} platform={platform} />}
      </ToolGate>
      <AdSlot placement="tool_page" />
      <section className="cx-sec"><h2>How to use it</h2><ol className="cx-steps">{steps.map((x) => <li key={x}>{x}</li>)}</ol></section>
      <section className="cx-sec"><h2>Good to know</h2><p>{note}</p>
        {t.row?.page_content?.split(/\n{2,}/).map((p: string, i: number) => <p key={i}>{p}</p>)}</section>
      <p className="cx-cta">Something not working? <Link href="/contact">Tell us about it</Link>.</p>
    </main><Footer /></>);
  }
  const p = await loadPage(params.slug);
  if (!p) notFound();
  const badge = params.slug === "about" ? "About us" : ["privacy-policy", "terms", "copyright-policy", "dmca"].includes(params.slug) ? "Legal" : undefined;
  // Give every section heading an anchor and build a short "On this page" list (ids are added after sanitising, so they are ours).
  const toc: { id: string; text: string }[] = [];
  const html = clean(p.page.content).replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, inner: string) => { const id = `s${toc.length + 1}`; toc.push({ id, text: inner.replace(/<[^>]+>/g, "").trim() }); return `<h2 id="${id}">${inner}</h2>`; });
  return (<><Header /><main className="wrap toolpage cx cx-page"><PageHead badge={badge} title={p.page.title} meta>Last updated {new Date(p.page.updated_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</PageHead>
    {toc.length >= 4 && <div className="cx-toc" role="navigation" aria-label="On this page"><strong>On this page</strong><ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol></div>}
    <article className="cx-doc"><div className="prose" dangerouslySetInnerHTML={{ __html: html }} /></article>
    <p className="cx-cta">Questions about this page? <Link href="/contact">Contact us</Link>.</p>
  </main><Footer /></>);
}
