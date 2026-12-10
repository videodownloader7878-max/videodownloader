import Link from "next/link";
import { canon } from "@/lib/seo";
import Header from "@/components/SiteHeader";
import Footer from "@/components/SiteFooter";
import PageHead from "@/components/PageHead";
import { getSupabase } from "@/lib/supabase";
import "./blog.css";
export const metadata = { alternates: { canonical: canon("/blog") }, title: "Blog – VideoDownloaderZ", description: "Tips, guides and news about video downloading and online tools." };
export const revalidate = 60;
const PER = 9;
const SELECT = "id,slug,title,excerpt,featured_image,published_at,reading_time,is_featured";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "");
type Post = { id: string; slug: string; title: string; excerpt: string | null; featured_image: string | null; published_at: string | null; reading_time: number | null; is_featured: boolean; categories?: { name: string } | null };
function Thumb({ p }: { p: Post }) {
  // eslint-disable-next-line @next/next/no-img-element
  return p.featured_image ? <img src={p.featured_image} alt="" loading="lazy" /> : <div className="bl-ph" aria-hidden="true">▶</div>;
}
export default async function Blog({ searchParams }: { searchParams: { page?: string; cat?: string } }) {
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const cat = (searchParams.cat ?? "").slice(0, 60);
  const sb = getSupabase();
  const now = new Date().toISOString();
  let posts: Post[] = [], count = 0, hero: Post | null = null, latest: Post[] = [], cats: [string, number][] = [];
  if (sb) {
    const sel = `${SELECT},categories${cat ? "!inner" : ""}(name)`;
    let q = sb.from("blog_posts").select(sel, { count: "exact" }).in("status", ["published", "scheduled"]).lte("published_at", now).order("published_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
    if (cat) q = q.eq("categories.name", cat);
    const main = await q; posts = (main.data ?? []) as unknown as Post[]; count = main.count ?? 0;
    if (page === 1 && !cat) {
      const f = await sb.from("blog_posts").select(`${SELECT},categories(name)`).in("status", ["published", "scheduled"]).lte("published_at", now).eq("is_featured", true).order("published_at", { ascending: false }).limit(1);
      hero = ((f.data ?? [])[0] as unknown as Post) ?? posts[0] ?? null;
    } else if (page === 1 && cat) hero = posts[0] ?? null;
    const [l, c] = await Promise.all([
      sb.from("blog_posts").select(`${SELECT},categories(name)`).in("status", ["published", "scheduled"]).lte("published_at", now).order("published_at", { ascending: false }).limit(5),
      sb.from("blog_posts").select("categories(name)").in("status", ["published", "scheduled"]).lte("published_at", now).limit(500),
    ]);
    latest = (l.data ?? []) as unknown as Post[];
    const map = new Map<string, number>();
    ((c.data ?? []) as unknown as { categories: { name: string } | null }[]).forEach((r) => { const n = r.categories?.name; if (n) map.set(n, (map.get(n) ?? 0) + 1); });
    cats = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }
  const grid = posts.filter((p) => p.id !== hero?.id);
  const pages = Math.max(1, Math.ceil(count / PER));
  const href = (n: number) => `/blog?${cat ? `cat=${encodeURIComponent(cat)}&` : ""}page=${n}`;
  return (<><Header /><main className="wrap toolpage" style={{ maxWidth: 1180 }}>
    <PageHead badge="Blog" title="Tips, guides and news">Helpful articles and updates about video, audio and online tools.</PageHead>
    {posts.length === 0 ? <div className="cx-empty" style={{ maxWidth: 560, margin: "10px auto 0" }}><h3>No articles yet</h3><p>Published articles will appear here. In the meantime, you can try one of our free tools.</p><Link className="btn" href="/tools">Browse tools</Link></div> :
    <div className="bl">
      <div>
        {hero && page === 1 && <Link href={`/blog/${hero.slug}`} className="bl-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {hero.featured_image ? <img src={hero.featured_image} alt="" /> : <div className="bl-ph" aria-hidden="true">▶</div>}
          <div className="bl-ov">{hero.categories?.name && <span className="bl-cat">{hero.categories.name}</span>}<h2>{hero.title}</h2>{hero.excerpt && <p>{hero.excerpt}</p>}<span className="bl-btn">Read More</span></div>
        </Link>}
        {cat && <p className="bl-meta" style={{ margin: "14px 0 0" }}>Category: <b>{cat}</b> · <Link href="/blog" style={{ textDecoration: "underline" }}>Show all</Link></p>}
        {grid.length > 0 && <div className="bl-grid">{grid.map((p) => (
          <Link key={p.id} href={`/blog/${p.slug}`} className="bl-card"><Thumb p={p} />
            <div className="bl-body">{p.categories?.name && <span className="bl-k">{p.categories.name}</span>}<h3>{p.title}</h3><span className="bl-meta">{fmt(p.published_at)}{p.reading_time ? ` · ${p.reading_time} min read` : ""}</span></div>
          </Link>))}</div>}
        {pages > 1 && <div className="pager">{page > 1 ? <Link className="btn" href={href(page - 1)}>← Newer</Link> : <span />}{page < pages && <Link className="btn" href={href(page + 1)}>Older →</Link>}</div>}
      </div>
      <aside className="bl-side" aria-label="Blog sidebar">
        {latest.length > 0 && <div className="bl-box"><h3>Latest posts</h3>{latest.map((p) => (
          <Link key={p.id} href={`/blog/${p.slug}`} className="bl-pop"><Thumb p={p} /><span><b>{p.title}</b><small>{fmt(p.published_at)}</small></span></Link>))}</div>}
        {cats.length > 0 && <div className="bl-box"><h3>Categories</h3><div className="bl-chips">{cats.map(([n, c]) => (
          <Link key={n} href={`/blog?cat=${encodeURIComponent(n)}`} className={`bl-chip${n === cat ? " on" : ""}`}>{n} ({c})</Link>))}</div></div>}
        <div className="bl-box bl-cta"><h3>Free video tools</h3><p>Download videos from YouTube, Facebook, Instagram, TikTok and more in one click.</p><Link className="btn" href="/tools">Browse tools</Link></div>
      </aside>
    </div>}
  </main><Footer /></>);
}

