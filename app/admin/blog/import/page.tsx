import Link from "next/link";
import { requireRole, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMediaList } from "@/lib/media";
import ImportClient from "@/components/admin/ImportClient";
import { savePost } from "../../actions2";
export default async function ImportPost() {
  const me = await requireRole("editor"); const sb = createClient();
  const [cats, media, linkPosts, linkPages, staff] = await Promise.all([
    sb.from("categories").select("id,name").order("name"), getMediaList(),
    sb.from("blog_posts").select("title,slug").in("status", ["published", "scheduled"]).order("published_at", { ascending: false }).limit(50),
    sb.from("pages").select("title,slug").eq("status", "published").limit(30),
    hasRole(me, "admin") ? sb.from("profiles").select("id,full_name,email").in("role", ["super_admin", "admin", "editor"]) : Promise.resolve({ data: [] as any[] }),
  ]);
  const links = [...(linkPosts.data ?? []).map((x) => ({ title: x.title, href: `/blog/${x.slug}` })), ...(linkPages.data ?? []).map((x) => ({ title: x.title, href: `/${x.slug}` }))];
  return (<><p><Link href="/admin/blog">← All articles</Link></p><h1>Import article from Word</h1>
    <ImportClient action={savePost.bind(null, "new")} categories={cats.data ?? []} authors={(staff.data ?? []).map((a: any) => ({ id: a.id, name: a.full_name ?? a.email }))} media={media} links={links} /></>);
}
