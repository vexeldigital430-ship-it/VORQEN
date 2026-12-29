"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SavedPage() {
  const db = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { window.location.href = "/login?next=/saved"; return; }
    const { data, error: e } = await db.from("saved_posts")
      .select("post_id,created_at,posts!saved_posts_post_id_fkey(id,body,created_at,author_id,profiles!posts_author_id_fkey(display_name,username))")
      .eq("user_id", auth.user.id).order("created_at", { ascending: false });
    if (e) setError(e.message);
    setRows(data || []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function remove(id: string) {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return;
    const { error: e } = await db.from("saved_posts").delete().eq("user_id", auth.user.id).eq("post_id", id);
    if (e) setError(e.message); else setRows((old) => old.filter((x) => x.post_id !== id));
  }

  return <div className="shell" style={{ maxWidth: 850, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <section className="card"><h1 style={{ marginTop: 0 }}><Bookmark size={22} style={{ verticalAlign: "middle" }} /> منشوراتي المحفوظة</h1><p className="muted">كل المنشورات التي حفظتها للرجوع إليها لاحقًا.</p></section>
    {error && <div className="card" style={{ color: "#ffb5b5", marginTop: 14 }}>{error}</div>}
    {loading ? <div className="card" style={{ marginTop: 14 }}>جارٍ التحميل...</div> : rows.length ? rows.map((row) => {
      const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
      return <article className="card" key={row.post_id} style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div><strong>{post?.profiles?.display_name || "عضو فوركين"}</strong><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{post?.body || "منشور وسائط"}</p><span className="muted">{post?.created_at ? new Date(post.created_at).toLocaleString("ar-EG") : ""}</span></div>
          <button className="btn secondary" onClick={() => void remove(row.post_id)} aria-label="إزالة من المحفوظات"><Trash2 size={16} /></button>
        </div>
      </article>;
    }) : <div className="card" style={{ marginTop: 14, textAlign: "center", padding: 35 }}>لا توجد منشورات محفوظة حتى الآن.</div>}
  </div>;
}
