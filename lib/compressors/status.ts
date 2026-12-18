import { getSupabase } from "@/lib/supabase";
// First-paint status for ToolGate (same rule as the downloader pages: no row or no Supabase means "on").
// ToolGate re-checks the live status in the browser, and /api/tools/access enforces it on the server.
export async function initialStatus(slug: string): Promise<{ enabled: boolean; message: string | null }> {
  const sb = getSupabase();
  if (!sb) return { enabled: true, message: null };
  const { data } = await sb.from("tools").select("is_enabled,maintenance_message").eq("slug", slug).maybeSingle();
  return { enabled: data ? data.is_enabled !== false : true, message: data?.maintenance_message ?? null };
}
