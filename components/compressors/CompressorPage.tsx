import Link from "next/link";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import PageHead from "@/components/PageHead";
import ToolGate from "@/components/ToolGate";
import AdSlot from "@/components/AdSlot";
import { compressors } from "@/lib/compressors/registry";
import { faqJsonLd, pages } from "@/lib/compressors/content";
import { initialStatus } from "@/lib/compressors/status";

// Shared layout of the four tool pages (same look as the downloader pages). The tool itself is passed in as children.
export default async function CompressorPage({ slug, children }: { slug: string; children: React.ReactNode }) {
  const c = pages[slug];
  const st = await initialStatus(slug);
  return (<><Header />
    <main className="wrap toolpage cx cx-tool">
      <Link href="/compressors" className="cx-back">← All compressors</Link>
      <PageHead badge="Free compressor" title={c.h1}>{c.lead}</PageHead>
      <ToolGate slug={slug} initial={st}>{children}</ToolGate>
      <AdSlot placement="tool_page" />
      <section className="cx-sec"><h2>Introduction</h2>{c.intro.map((p) => <p key={p}>{p}</p>)}</section>
      <section className="cx-sec"><h2>How to use this tool</h2><ol className="cx-steps">{c.steps.map((x) => <li key={x}>{x}</li>)}</ol></section>
      {c.sections.map((s) => (<section className="cx-sec" key={s.h}><h2>{s.h}</h2>{s.p && <p>{s.p}</p>}{s.ul && <ul>{s.ul.map((x) => <li key={x}>{x}</li>)}</ul>}{s.after && <p>{s.after}</p>}</section>))}
      <section className="cx-sec"><h2>Frequently asked questions</h2><div className="cx-faq">{c.faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div></section>
      <section className="cx-sec"><h2>More compressors</h2><ul className="cx-chips">{c.related.map((r) => { const x = compressors.find((k) => k.slug === r)!; return <li key={r}><Link href={`/${r}`}>{x.name}</Link></li>; })}<li><Link href="/compressors">All compressors</Link></li><li><Link href="/video-to-mp3">Video to MP3</Link></li><li><Link href="/tools">All video tools</Link></li></ul></section>
      <p className="cx-cta">Something not working? <Link href="/contact">Tell us about it</Link>.</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd(c.faqs) }} />
    </main><Footer /></>);
}
