"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
export default function Header({ brandName = "MediaAura", tagline = "Download · Convert · Enjoy", logoUrl = "" }: { brandName?: string; tagline?: string; logoUrl?: string }) {
  const [theme, setTheme] = useState("dark");
  const [role, setRole] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const pathname = usePathname() || "/";
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => { window.removeEventListener("hashchange", sync); window.removeEventListener("popstate", sync); };
  }, [pathname]);
  const isActive = (key: string) => {
    if (key === "home") return pathname === "/" && hash !== "#tools";
    if (key === "tools") return pathname === "/" && hash === "#tools";
    return pathname === "/" + key || pathname.startsWith("/" + key + "/");
  };
  const cls = (key: string): string | undefined => (isActive(key) ? "on" : undefined);
  const cur = (key: string): "page" | undefined => (isActive(key) ? "page" : undefined);
  useEffect(() => {
    try { const s = localStorage.getItem("theme"); if (s === "light" || s === "dark") { setTheme(s); document.documentElement.dataset.theme = s; } } catch {}
    let cached: string | null | undefined;
    try { const c = sessionStorage.getItem("role"); if (c !== null) cached = c === "" ? null : c; } catch {}
    if (cached !== undefined) { setRole(cached); setReady(true); }
    fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      setRole(d.role || null); setReady(true);
      try { sessionStorage.setItem("role", d.role || ""); } catch {}
    }).catch(() => { setRole(null); setReady(true); });
  }, []);
  function toggle() {
    const n = theme === "dark" ? "light" : "dark";
    setTheme(n); document.documentElement.dataset.theme = n;
    try { localStorage.setItem("theme", n); } catch {}
  }
  async function signOut() { try { sessionStorage.removeItem("role"); } catch {} await fetch("/api/auth/signout", { method: "POST" }); window.location.href = "/"; }
  const staff = role === "editor" || role === "admin" || role === "super_admin";
  return (
    <header><div className="wrap">
      <a className="brand" href="/">{logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logoUrl} alt="" width={40} height={40} style={{ borderRadius: 12 }} /> : <span className="logo">▶</span>}<span>{brandName}<small>{tagline}</small></span></a>
      <nav aria-label="Main">
        <a className={cls("home")} aria-current={cur("home")} href="/">Home</a>
        <a className={cls("tools")} aria-current={cur("tools")} href="/#tools">All Tools</a>
        <a className={cls("blog")} aria-current={cur("blog")} href="/blog">Blog</a>
        <a className={cls("about")} aria-current={cur("about")} href="/about">About</a>
        <a className={cls("contact")} aria-current={cur("contact")} href="/contact">Contact</a>
      </nav>
      <div className="hr" style={{ visibility: ready ? "visible" : "hidden" }}>
        <button className="tg" onClick={toggle} aria-label="Toggle light and dark theme">☀ ☾</button>
        {staff && <a className="btn" href="/admin">Admin Dashboard</a>}
        {role ? <button className="btn" onClick={signOut}>Sign out</button> : <a className="btn" href="/signin">Sign In</a>}
      </div>
    </div></header>
  );
}
