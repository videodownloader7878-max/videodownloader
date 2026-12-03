import type { Metadata } from "next";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import PageHead from "@/components/PageHead";
import { tools } from "@/lib/tools";
export const metadata: Metadata = {
  title: "All Tools – VideoDownloaderZ",
  description: "Browse every VideoDownloaderZ tool: video downloaders for popular platforms, a video to MP3 converter and more.",
};
export default function AllTools() {
  return (<>
    <Header />
    <main className="wrap toolpage tools-all cx" style={{ maxWidth: 1120 }}>
      <PageHead badge="All Tools" title="All Tools">Pick a platform below to get started.</PageHead>
      <section className="panel" aria-label="All tools">
        <div className="grid">{tools.map((t) => (<a key={t.slug} className="tool" href={`/${t.slug}`}><span className="ic" style={{ background: t.bg }}>{t.glyph}</span><span>{t.name}</span><em>›</em></a>))}</div>
      </section>
    </main>
    <Footer />
  </>);
}

