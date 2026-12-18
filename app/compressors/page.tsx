import Link from "next/link";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import PageHead from "@/components/PageHead";
import { compressors } from "@/lib/compressors/registry";
import { faqJsonLd, landing, metaFor } from "@/lib/compressors/content";
export const revalidate = 60;
export const metadata = metaFor("compressors");
export default function Compressors() {
  const L = landing;
  return (<><Header />
    <main className="wrap toolpage tools-all cx" style={{ maxWidth: 1120 }}>
      <PageHead badge="Free tools" title={L.h1}>{L.lead}</PageHead>
      <div className="tl-intro">{L.intro.map((p) => <p key={p}>{p}</p>)}</div>
      <section className="panel" aria-label="Compressors"><h2>Choose a compressor</h2><p className="sub">Four free tools. Tap one to open it.</p>
        <div className="cz-cards">{compressors.map((c) => (<Link key={c.slug} href={`/${c.slug}`} className="card cz-card"><span className="ic" style={{ background: c.bg }} aria-hidden="true">{c.glyph}</span><h3>{c.name}</h3><p>{c.short}</p><span className="btn">Open tool →</span></Link>))}</div></section>
      <h2 className="tl-h">Which compressor do I need?</h2><p className="tl-sub">Pick by the kind of file you have.</p>
      <div className="tl-tablewrap"><table className="tl-table"><thead><tr><th>Your file</th><th>Use</th></tr></thead><tbody>{L.choose.map(([need, slug]) => <tr key={slug}><td>{need}</td><td><Link href={`/${slug}`}>{compressors.find((c) => c.slug === slug)!.name} →</Link></td></tr>)}</tbody></table></div>
      <h2 className="tl-h">How the compressors work</h2><p className="tl-sub">Four quick steps, the same in every tool.</p>
      <ol className="tl-steps">{L.how.map((x) => <li key={x}>{x}</li>)}</ol>
      <h2 className="tl-h">Why use these compressors?</h2><p className="tl-sub">What you can expect from them.</p>
      <div className="tl-why">{L.why.map(([h, p]) => <div key={h}><h3>{h}</h3><p>{p}</p></div>)}</div>
      <h2 className="tl-h">Frequently asked questions</h2><p className="tl-sub">Quick answers about the compressors.</p>
      <div className="tl-faq">{L.faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
      <section className="tl-cta"><h2>Need to download or convert a video instead?</h2><p>See all our video tools, or turn a video file into MP3 audio.</p>
        <Link className="btn" href="/tools">All video tools →</Link><Link className="btn alt" href="/video-to-mp3">Video to MP3</Link></section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd(L.faqs) }} />
    </main><Footer /></>);
}
