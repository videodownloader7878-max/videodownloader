// Turns the HTML that mammoth produces from a Word file into a ready blog draft.
// Pure functions only (no server imports) so they are easy to test.
//
// Word file layout: instruction lines at the top ("Title: ...", "SEO Title: ...", "Meta Description: ..."),
// then a marker line ("Content:" or "---"), then the article. Everything is optional; missing SEO fields are filled automatically.

export type ImportFields = {
  title: string; slug: string; excerpt: string; seo_title: string; meta_description: string;
  target_keyword: string; secondary_keywords: string[]; category: string; tags: string[];
  featured_image: string; canonical_url: string; og_title: string; og_description: string; og_image: string;
  schema_type: string; faq: string;
};
export type ImportResult = { fields: ImportFields; html: string; words: number; found: string[]; filled: string[]; warnings: string[] };

type Key = keyof ImportFields | "status" | "author" | "ignore";
const ALIASES: Record<string, Key> = {
  title: "title", posttitle: "title", articletitle: "title", blogtitle: "title", h1: "title", headline: "title",
  slug: "slug", url: "slug", permalink: "slug", urlslug: "slug", posturl: "slug",
  seotitle: "seo_title", metatitle: "seo_title", pagetitle: "seo_title", titletag: "seo_title",
  metadescription: "meta_description", description: "meta_description", seodescription: "meta_description", metadesc: "meta_description",
  focuskeyword: "target_keyword", keyword: "target_keyword", targetkeyword: "target_keyword", primarykeyword: "target_keyword", mainkeyword: "target_keyword", focuskeyphrase: "target_keyword", keyphrase: "target_keyword",
  secondarykeywords: "secondary_keywords", secondarykeyword: "secondary_keywords", keywords: "secondary_keywords", lsikeywords: "secondary_keywords", relatedkeywords: "secondary_keywords", additionalkeywords: "secondary_keywords",
  category: "category", categories: "category",
  tags: "tags", tag: "tags",
  excerpt: "excerpt", summary: "excerpt", shortdescription: "excerpt", intro: "excerpt",
  featuredimage: "featured_image", featuredimageurl: "featured_image", coverimage: "featured_image", image: "featured_image", thumbnail: "featured_image", featuredphoto: "featured_image",
  canonical: "canonical_url", canonicalurl: "canonical_url",
  ogtitle: "og_title", opengraphtitle: "og_title", socialtitle: "og_title",
  ogdescription: "og_description", opengraphdescription: "og_description", socialdescription: "og_description",
  ogimage: "og_image", socialimage: "og_image", opengraphimage: "og_image",
  schema: "schema_type", schematype: "schema_type", articleschema: "schema_type",
  faq: "faq", faqs: "faq", frequentlyaskedquestions: "faq",
  status: "status", poststatus: "status", author: "author", writer: "author", date: "ignore", publishdate: "ignore",
};
const MULTI = new Set<Key>(["faq", "tags", "secondary_keywords"]);
const MARKER = /^(?:content|body|article|article\s*content|blog\s*content|post\s*content|blog\s*post|draft|start\s*of\s*(?:article|content)|article\s*starts?\s*here)\s*[:：\-–]?$/i;
const RULE = /^[\-–—_=*~·.\s]{3,}$/;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
export const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
export const toText = (html: string) => decode(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|li|h[1-6]|tr)>/gi, "\n").replace(/<[^>]*>/g, "")).replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const VOID = new Set(["br", "hr", "img", "input", "meta", "link"]);

type Block = { tag: string; html: string; text: string };
// Splits flat HTML into its top-level elements, tracking nesting so lists with sub-lists stay in one piece.
export function splitBlocks(html: string): Block[] {
  const out: Block[] = []; const re = /<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi; let depth = 0, start = -1, tag = "", m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const closing = m[1] === "/", name = m[2].toLowerCase(), selfClose = m[3] === "/" || VOID.has(name);
    if (depth === 0) {
      if (closing) continue;
      if (selfClose) { out.push({ tag: name, html: m[0], text: "" }); continue; }
      depth = 1; start = m.index; tag = name; continue;
    }
    if (selfClose) continue;
    depth += closing ? -1 : 1;
    if (depth === 0) { const h = html.slice(start, re.lastIndex); out.push({ tag, html: h, text: toText(h) }); }
  }
  return out;
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
const norm = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");
const list = (v: string) => [...new Set(v.split(/[,،;\n]+/).map((x) => x.replace(/^[\s•\-*\d.)]+/, "").trim()).filter(Boolean))];
const cut = (s: string, n: number) => { if (s.length <= n) return s; const c = s.slice(0, n - 1); const i = c.lastIndexOf(" "); return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[\s,;:–-]+$/, "") + "…"; };

// "Q: ... A: ...", "Q1. ... A1. ..." or "Question | Answer" lines become "Question | Answer" lines (the format the editor stores).
export function parseFaq(raw: string): string {
  const pairs: { q: string; a: string }[] = []; let cur: { q: string; a: string } | null = null; let inA = false;
  for (const line of raw.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const q = line.match(/^(?:q(?:uestion)?\s*\d*\s*[:.)\-–]\s*)(.+)$/i), a = line.match(/^(?:a(?:nswer|ns)?\s*\d*\s*[:.)\-–]\s*)(.+)$/i);
    if (q) { cur = { q: q[1].trim(), a: "" }; pairs.push(cur); inA = false; }
    else if (a && cur) { cur.a = a[1].trim(); inA = true; }
    else if (line.includes("|")) { const [x, ...y] = line.split("|"); cur = { q: x.replace(/^[\s•\-*\d.)]+/, "").trim(), a: y.join("|").trim() }; pairs.push(cur); inA = true; }
    else if (cur && inA) cur.a += " " + line;
    else if (cur && !cur.a) cur.a = line;
    else { cur = { q: line.replace(/^[\s•\-*\d.)]+/, ""), a: "" }; pairs.push(cur); inA = false; }
  }
  return pairs.filter((p) => p.q && p.a).slice(0, 20).map((p) => `${p.q} | ${p.a}`).join("\n");
}

export function parseWordHtml(html: string, opts: { firstImageUrl?: string } = {}): ImportResult {
  const f: ImportFields = { title: "", slug: "", excerpt: "", seo_title: "", meta_description: "", target_keyword: "", secondary_keywords: [], category: "", tags: [], featured_image: "", canonical_url: "", og_title: "", og_description: "", og_image: "", schema_type: "", faq: "" };
  const found: string[] = [], filled: string[] = [], warnings: string[] = [];
  const blocks = splitBlocks(html); const raw: Partial<Record<Key, string>> = {};
  let i = 0, current: Key | null = null, wantValue = false; let lead: Block | null = null;
  // If a "Content:" / "---" marker exists near the top, everything above it is instructions: unknown lines are skipped, not treated as the article.
  const markerAt = blocks.slice(0, 40).findIndex((b) => b.tag === "hr" || (b.text && (MARKER.test(b.text) || RULE.test(b.text))));
  const put = (k: Key, v: string) => { raw[k] = (raw[k] ? raw[k] + "\n" : "") + v; };
  for (; i < blocks.length; i++) {
    const b = blocks[i];
    const inMeta = markerAt >= 0 && i < markerAt;
    if (inMeta && b.text && !(b.tag === "h1" && !lead && current === null)) {
      const mm = b.text.match(/^\s*([A-Za-z][A-Za-z0-9 \/&.\-]{0,38}?)\s*[:：]\s*([\s\S]*)$/); const nk0 = mm ? norm(mm[1]) : "";
      const k0 = mm ? (ALIASES[nk0] ?? ALIASES[nk0.replace(/(url|link)$/, "")]) : undefined;
      if (!k0 && !(current && (wantValue || MULTI.has(current)))) { warnings.push(`Instruction line not recognised and skipped: “${b.text.slice(0, 50)}”`); continue; }
    }
    if (b.tag === "h1" && b.text && !lead && current === null && !MARKER.test(b.text)) { lead = b; continue; }
    if (/^h[1-6]$/.test(b.tag) && (b.text.length > 0)) { if (!MARKER.test(b.text)) break; i++; break; }
    if (b.tag === "hr" || (b.text && RULE.test(b.text)) ) { i++; break; }
    if (!b.text) continue;
    if (MARKER.test(b.text)) { i++; break; }
    if (b.tag === "table" || b.tag === "blockquote") break;
    const isList = b.tag === "ul" || b.tag === "ol";
    if (isList) { if (current && (MULTI.has(current) || wantValue)) { put(current, b.text); wantValue = false; continue; } break; }
    const m = b.text.match(/^\s*([A-Za-z][A-Za-z0-9 \/&.\-]{0,38}?)\s*[:：]\s*([\s\S]*)$/);
    const nk = m ? norm(m[1]) : ""; const key = m ? (ALIASES[nk] ?? ALIASES[nk.replace(/(url|link)$/, "")]) : undefined;
    if (key) { current = key; wantValue = !m![2].trim(); if (m![2].trim()) put(key, m![2].trim()); continue; }
    if (current && (wantValue || MULTI.has(current))) { put(current, b.text); wantValue = false; continue; }
    break;
  }
  let body = blocks.slice(i);
  if (lead) { if (Object.keys(raw).length) { if (!raw.title) put("title", lead.text); } else body.unshift(lead); }
  const one = (k: Key) => (raw[k] ?? "").replace(/\s*\n\s*/g, " ").trim();
  const text1: (keyof ImportFields)[] = ["title", "slug", "seo_title", "meta_description", "target_keyword", "excerpt", "category", "canonical_url", "og_title", "og_description", "og_image", "featured_image", "schema_type"];
  for (const k of text1) { const v = one(k); if (v) { (f as any)[k] = v; found.push(k); } }
  if (raw.secondary_keywords) { f.secondary_keywords = list(raw.secondary_keywords).slice(0, 10); found.push("secondary_keywords"); }
  if (raw.tags) { f.tags = list(raw.tags).slice(0, 15); found.push("tags"); }
  if (raw.faq) { f.faq = parseFaq(raw.faq); if (f.faq) found.push("faq"); }
  if (raw.status && !/^draft$/i.test(one("status"))) warnings.push(`Status "${one("status")}" in the file was ignored: imports are always saved as a draft so you can review first.`);

  // Title: from the file, else the first heading / Word "Title" style in the article.
  const firstH = body.findIndex((b) => /^h[1-6]$/.test(b.tag) && b.text);
  if (!f.title) { const h1 = body.findIndex((b) => b.tag === "h1" && b.text); if (h1 >= 0 && h1 <= 2) { f.title = body[h1].text; body.splice(h1, 1); filled.push("title (from first heading)"); } else if (firstH === 0) { f.title = body[0].text; body.splice(0, 1); filled.push("title (from first heading)"); } }
  else { const d = body.findIndex((b) => b.tag === "h1" && b.text.toLowerCase() === f.title.toLowerCase()); if (d >= 0 && d <= 2) body.splice(d, 1); }
  // One H1 per page: the site prints the title as H1, so any other H1 in the article becomes H2.
  body = body.map((b) => b.tag === "h1" ? { ...b, tag: "h2", html: b.html.replace(/^<h1\b/i, "<h2").replace(/<\/h1>$/i, "</h2>") } : b);
  if (!f.title) { const p = body.findIndex((b) => b.text); if (p >= 0 && body[p].tag === "p" && body[p].text.length <= 120) { f.title = body[p].text; body.splice(p, 1); filled.push("title (from first line)"); } }
  if (!f.title) warnings.push("No title found. Add a line like “Title: Your title” at the top of the Word file.");

  const html2 = body.map((b) => b.html).join("\n")
    .replace(/<p>\s*(?:<strong>)?\s*(?:<\/strong>)?\s*<\/p>/gi, "").replace(/<a id="[^"]*"><\/a>/gi, "");
  const plain = toText(html2); const words = plain.split(/\s+/).filter(Boolean).length;
  const firstPara = body.find((b) => b.tag === "p" && b.text.length >= 40)?.text ?? plain;

  if (f.slug) { const s = slugify(f.slug.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/+(blog\/)?/i, "")); if (s !== f.slug) { f.slug = s; } }
  if (!f.slug && f.title) { f.slug = slugify(f.title); filled.push("slug"); }
  if (!f.excerpt) { f.excerpt = cut(f.meta_description || firstPara, 200); if (f.excerpt) filled.push("excerpt"); }
  if (!f.seo_title && f.title) { f.seo_title = f.title; filled.push("seo_title"); }
  if (!f.meta_description) { f.meta_description = cut(firstPara, 155); if (f.meta_description) filled.push("meta_description"); }
  if (!f.og_title && f.seo_title) { f.og_title = f.seo_title; filled.push("og_title"); }
  if (!f.og_description && f.meta_description) { f.og_description = f.meta_description; filled.push("og_description"); }
  if (!f.schema_type) f.schema_type = "Article";
  else { const t = ["Article", "BlogPosting", "NewsArticle"].find((x) => x.toLowerCase() === f.schema_type.toLowerCase()); f.schema_type = t ?? (/^(none|no)$/i.test(f.schema_type) ? "none" : "Article"); }
  if (!f.featured_image && opts.firstImageUrl) { f.featured_image = opts.firstImageUrl; filled.push("featured_image (first image in the file)"); }
  if (f.featured_image && !/^https:\/\//i.test(f.featured_image)) { warnings.push("Featured image must be an https:// link, so it was left empty."); f.featured_image = ""; }
  if (f.canonical_url && !/^https:\/\//i.test(f.canonical_url)) { warnings.push("Canonical URL must start with https://, so it was left empty."); f.canonical_url = ""; }
  if (f.og_image && !/^https:\/\//i.test(f.og_image)) { warnings.push("Social image must be an https:// link, so it was left empty."); f.og_image = ""; }

  const kw = f.target_keyword.toLowerCase();
  if (!f.target_keyword) warnings.push("No focus keyword. Add “Focus Keyword: ...” so the SEO checklist can check it.");
  else {
    if (!f.seo_title.toLowerCase().includes(kw)) warnings.push("The focus keyword is not in the SEO title.");
    if (!f.meta_description.toLowerCase().includes(kw)) warnings.push("The focus keyword is not in the meta description.");
    if (!plain.split(/\s+/).slice(0, 150).join(" ").toLowerCase().includes(kw)) warnings.push("The focus keyword is not in the first 150 words.");
  }
  if (f.seo_title.length > 65) warnings.push(`SEO title is ${f.seo_title.length} characters (best 30–65).`);
  else if (f.seo_title.length && f.seo_title.length < 30) warnings.push(`SEO title is only ${f.seo_title.length} characters (best 30–65).`);
  if (f.meta_description.length > 160) warnings.push(`Meta description is ${f.meta_description.length} characters (best 70–160).`);
  else if (f.meta_description.length && f.meta_description.length < 70) warnings.push(`Meta description is only ${f.meta_description.length} characters (best 70–160).`);
  if (words < 300) warnings.push(`The article has ${words} words (aim for 300+).`);
  if (!/<h2/i.test(html2)) warnings.push("No H2 headings found. Use Word’s Heading 2 style for sections.");
  if (!f.faq) warnings.push("No FAQs found (optional). Add “FAQ:” followed by Q: / A: lines.");
  return { fields: f, html: html2, words, found, filled, warnings };
}

// Images that mammoth uploaded without alt text get the focus keyword or title.
export const fillAlt = (html: string, alt: string) => html.replace(/<img\b([^>]*?)\balt="[^"]*"([^>]*)>/gi, (m, a: string, b: string) => /alt=""/.test(m) ? `<img${a}alt="${esc(alt)}"${b}>` : m);
