"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function NotificationsPage() {
  const db = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");

  async function load() {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { window.location.href = "/login?next=/notifications"; return; }
    setUserId(auth.user.id);
    const { data, error: e } = await db.from("notifications")
      .select("id,kind,title,body,target_url,read_at,created_at,actor_id")
      .eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(100);
    if (e) setError(e.message);
    setRows(data || []);
    setLoading(false);
  }
  useEffect(() => {
    let channel: any = null;
    let cancelled = false;

    async function setupRealtime() {
      await load();
      const { data: auth } = await db.auth.getUser();
      if (!auth.user || cancelled) return;
      channel = db.channel("notifications:" + auth.user.id)
        .on("postgres_changes", {
          event: "INSERT", schema: "public", table: "notifications",
          filter: "user_id=eq." + auth.user.id,
        }, (payload) => {
          const incoming = payload.new as any;
          setRows((old) => [incoming, ...old.filter((item) => item.id !== incoming.id)].slice(0, 100));
        })
        .subscribe();
    }

    void setupRealtime();
    return () => {
      cancelled = true;
      if (channel) void db.removeChannel(channel);
    };
  }, [db]);

  async function markRead(id: string) {
    const { error: e } = await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
    if (e) setError(e.message); else setRows((old) => old.map((x) => x.id === id ? { ...x, read_at: new Date().toISOString() } : x));
  }
  async function markAllRead() {
    const now = new Date().toISOString();
    const { error: e } = await db.from("notifications").update({ read_at: now }).eq("user_id", userId).is("read_at", null);
    if (e) setError(e.message); else setRows((old) => old.map((x) => ({ ...x, read_at: x.read_at || now })));
  }

  const unread = rows.filter((x) => !x.read_at).length;
  return <div className="shell" style={{ maxWidth: 850, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <section className="card">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div><h1 style={{ margin: 0 }}><Bell size={22} style={{ verticalAlign: "middle" }} /> الإشعارات</h1><p className="muted">لديك {unread} إشعار غير مقروء.</p></div>
        <button className="btn secondary" onClick={() => void markAllRead()} disabled={!unread}><CheckCheck size={16} style={{ verticalAlign: "middle" }} /> تحديد الكل كمقروء</button>
      </div>
    </section>
    {error && <div className="card" style={{ color: "#ffb5b5", marginTop: 14 }}>{error}</div>}
    {loading ? <div className="card" style={{ marginTop: 14 }}>جارٍ تحميل الإشعارات...</div> : rows.length ? rows.map((item) => <article className="card" key={item.id} style={{ marginTop: 12, opacity: item.read_at ? 0.72 : 1, borderColor: item.read_at ? "#262626" : "#666" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div><strong>{item.title}</strong><p style={{ margin: "6px 0", lineHeight: 1.8 }}>{item.body || item.kind}</p><span className="muted">{new Date(item.created_at).toLocaleString("ar-EG")}</span></div>
        {!item.read_at && <button className="btn secondary" onClick={() => void markRead(item.id)}>مقروء</button>}
      </div>
      {item.target_url && <p><Link className="muted" href={item.target_url}>فتح الإشعار</Link></p>}
    </article>) : <div className="card" style={{ marginTop: 14, textAlign: "center", padding: 35 }}>لا توجد إشعارات حتى الآن.</div>}
  </div>;
}
