import Link from "next/link";
import { HOME_SEO as H } from "@/lib/homeContent";
import { tools } from "@/lib/tools";
import { compressors } from "@/lib/compressors/registry";
import { homeCompressors as HC } from "@/lib/compressors/content";
const glyph = (slug: string) => tools.find((t) => t.slug === slug);
const Ic = ({ slug }: { slug: string }) => { const t = glyph(slug); return <span className="ic" style={{ background: t?.bg }} aria-hidden="true">{t?.glyph}</span>; };

export function HomeIntro() {
  return (<section className="hs hs-intro" aria-labelledby="hs-intro-h">
    <h2 id="hs-intro-h" className="sr-only">About VideoDownloaderZ</h2>
    {H.intro.map((p) => <p key={p}>{p}</p>)}
    <p className="hs-bold"><strong>{H.introBold}</strong></p>
    <div className="hs-btns"><Link className="btn" href="/youtube-downloader">Explore YouTube Downloader</Link><Link className="btn hs-ghost" href="/tools">Explore All Tools</Link><Link className="btn hs-ghost" href="/compressors">Explore Compressors</Link></div>
  </section>);
}

export function HomeAllCompressors() {
  return (<section className="hs" id="all-compressors" aria-labelledby="hs-comp-h">
    <h2 id="hs-comp-h">{HC.h2}</h2><p className="hs-sub">{HC.intro}</p>
    <div className="hs-cards">{HC.cards.map((c) => { const k = compressors.find((x) => x.slug === c.slug)!; return (
      <article className="hs-card" key={c.slug}>
        <header><span className="ic" style={{ background: k.bg }} aria-hidden="true">{k.glyph}</span><h3>{k.name}</h3></header>
        <p>{c.desc}</p>
        <ul>{c.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
        <Link className="btn" href={`/${c.slug}`}>{c.btn}</Link>
        <small><b>Related searches:</b> {c.rel}.</small>
      </article>); })}</div>
  </section>);
}

export function HomeAllTools() {
  return (<section className="hs" id="all-tools" aria-labelledby="hs-tools-h">
    <h2 id="hs-tools-h">{H.toolsH2}</h2><p className="hs-sub">{H.toolsIntro}</p>
    <div className="hs-cards">{H.cards.map((c) => (
      <article className="hs-card" key={c.slug}>
        <header><Ic slug={c.slug} /><h3>{c.name}</h3></header>
        <p>{c.desc}</p>
        {c.bullets.length > 0 && <ul>{c.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
        <Link className="btn" href={`/${c.slug}`}>{c.btn}</Link>
        <small><b>Related searches:</b> {c.rel}.</small>
      </article>))}</div>
  </section>);
}

export function HomeGuide() {
  return (<>
    <section className="hs" aria-labelledby="hs-why-h"><h2 id="hs-why-h">{H.whyH2}</h2>
      <div className="hs-why">{H.why.map((w, i) => <div key={w.h}><b>{i + 1}</b><h3>{w.h}</h3><p>{w.p}</p></div>)}</div></section>
    <section className="hs" aria-labelledby="hs-how-h"><h2 id="hs-how-h">{H.howH2}</h2>
      <ol className="hs-how">{H.how.map((s) => <li key={s.h}><div><strong>{s.h}</strong><p>{s.p}</p></div></li>)}</ol></section>
    <section className="hs" aria-labelledby="hs-find-h"><h2 id="hs-find-h">{H.findH2}</h2><p className="hs-sub">{H.tableIntro}</p>
      <div className="hs-table"><table><thead><tr><th>Your platform or task</th><th>Recommended tool</th></tr></thead>
        <tbody>{H.table.map((r) => <tr key={r.slug}><td>{r.task}</td><td><Link href={`/${r.slug}`}>{r.tool}</Link></td></tr>)}</tbody></table></div></section>
  </>);
}

export function HomeFaq() {
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: H.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (<section className="hs" id="faq" aria-labelledby="hs-faq-h"><h2 id="hs-faq-h">{H.faqH2}</h2>
    <div className="hs-faq">{H.faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
  </section>);
}

export function HomeResponsible() {
  return (<section className="hs hs-resp" aria-labelledby="hs-resp-h"><h2 id="hs-resp-h">{H.respH2}</h2>
    <p>{H.resp.intro}</p><ul>{H.resp.items.map((x) => <li key={x}>{x}</li>)}</ul><p className="hs-bold"><strong>{H.resp.closing}</strong></p></section>);
}

export function HomeFinalCta() {
  return (<section className="hs hs-final" aria-labelledby="hs-final-h"><h2 id="hs-final-h">{H.finalH2}</h2><p>{H.finalP}</p>
    <p><strong>{H.finalBold}</strong></p>
    <div className="hs-btns"><Link className="btn" href="/youtube-downloader">Explore YouTube Downloader</Link><Link className="btn" href="/instagram-downloader">Explore Instagram Downloader</Link><Link className="btn" href="/tiktok-downloader">Explore TikTok Downloader</Link><Link className="btn" href="/compressors">Explore Compressors</Link></div></section>);
}

