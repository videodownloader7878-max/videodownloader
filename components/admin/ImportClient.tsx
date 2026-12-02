"use client";
import { useState } from "react";
import PostForm from "@/components/admin/PostForm";
import type { LinkTarget } from "@/components/admin/EditorField";
import type { MediaItem } from "@/lib/media";
import type { ImportResult } from "@/lib/blogImport";
type Opt = { id: string; name: string };
type Props = { action: (prev: { error?: string }, f: FormData) => Promise<{ error?: string }>; categories: Opt[]; authors: Opt[]; media: MediaItem[]; links: LinkTarget[] };
const LABELS: Record<string, string> = { title: "Title", slug: "URL slug", seo_title: "SEO title", meta_description: "Meta description", target_keyword: "Focus keyword", secondary_keywords: "Secondary keywords", category: "Category", tags: "Tags", excerpt: "Excerpt", featured_image: "Featured image", canonical_url: "Canonical URL", og_title: "Open Graph title", og_description: "Open Graph description", og_image: "Social image", schema_type: "Schema type", faq: "FAQs" };

export default function ImportClient({ action, categories, authors, media, links }: Props) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [res, setRes] = useState<ImportResult | null>(null); const [run, setRun] = useState(0); const [name, setName] = useState("");
  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); const fd = new FormData(e.currentTarget); const file = fd.get("file");
    if (!(file instanceof File) || !file.size) { setError("Choose a Word (.docx) file first."); return; }
    setBusy(true); setName(file.name);
    try {
      const r = await fetch("/api/admin/blog-import", { method: "POST", body: fd }); const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || "Import failed."); setRes(null); } else { setRes(d as ImportResult); setRun((n) => n + 1); }
    } catch { setError("Network error. Please try again."); } finally { setBusy(false); }
  }
  const f = res?.fields;
  const cat = f ? categories.find((c) => c.name.toLowerCase() === f.category.toLowerCase()) : undefined;
  const post = f && res ? { title: f.title, slug: f.slug, excerpt: f.excerpt, content: res.html, featured_image: f.featured_image, status: "draft", category_id: cat?.id ?? "", category_new: cat ? "" : f.category, is_featured: false } : null;
  const seo = f ? { seo_title: f.seo_title, meta_description: f.meta_description, target_keyword: f.target_keyword, secondary_keywords: f.secondary_keywords, canonical_url: f.canonical_url, og_title: f.og_title, og_description: f.og_description, og_image: f.og_image, schema_json: { type: f.schema_type }, robots_index: true, robots_follow: true } : null;
  const got = res ? res.found.map((k) => LABELS[k] ?? k) : [];
  return (<>
    <div className="a-card a-form" style={{ maxWidth: 760 }}>
      <h3>1. Upload your Word file</h3>
      <form onSubmit={upload} className="a-form">
        <input type="file" name="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required />
        <div className="a-inline"><button className="a-btn p" disabled={busy}>{busy ? "Reading file…" : "Read file & prepare draft"}</button><a className="a-btn" href="/blog-template.docx" download>Download Word template</a></div>
      </form>
      {error && <p role="alert" className="a-flash a-err">{error}</p>}
      <details><summary>How to write the Word file</summary>
        <p className="a-muted">Put instruction lines at the top, one per line as <b>Name: value</b>. Then a line with <b>Content:</b> (or a line of dashes) and write the article below it using Word’s Heading 2 / Heading 3 styles, lists, tables, links and pictures.</p>
        <pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{`Title: How to Download YouTube Videos Safely
Slug: download-youtube-videos-safely
SEO Title: How to Download YouTube Videos Safely in 2026
Meta Description: Learn the safe way to ... (70–160 characters)
Focus Keyword: download youtube videos
Secondary Keywords: save video, youtube offline
Category: Guides
Tags: youtube, video downloader
Excerpt: One or two lines shown on the blog list
Featured Image: https://… (optional, first picture is used if blank)
Canonical URL: (optional)
OG Title / OG Description / OG Image: (optional)
Schema: Article
FAQ:
Q: Is it legal?
A: Short answer here.
Content:
(your article starts here)`}</pre>
        <p className="a-muted">Everything is optional. Missing slug, excerpt, SEO title, meta description and social fields are filled in automatically. The article is always saved as a <b>draft</b>.</p>
      </details>
    </div>
    {res && post && seo && (<>
      <div className="a-card" style={{ maxWidth: 760, marginTop: 16 }}>
        <h3>2. Review the draft{name ? ` · ${name}` : ""}</h3>
        <p className="a-muted">{res.words} words · {got.length} instruction field{got.length === 1 ? "" : "s"} read from the file.</p>
        {got.length > 0 && <p><b>Read from your file:</b> {got.join(", ")}</p>}
        {res.filled.length > 0 && <p><b>Filled in automatically:</b> {res.filled.join(", ")}</p>}
        {res.warnings.length > 0 ? <><b>Check these:</b><ul className="a-check">{res.warnings.map((w) => <li key={w} className="no">{w}</li>)}</ul></> : <p className="a-muted">No problems found.</p>}
        <p className="a-muted">Edit anything below, then click <b>Save article</b>. It is saved as a draft until you publish it.</p>
      </div>
      <div style={{ marginTop: 16 }}><PostForm key={run} action={action} post={post} seo={seo} categories={categories} tagsText={f!.tags.join(", ")} faqText={f!.faq} authors={authors} media={media} links={links} /></div>
    </>)}
  </>);
}
