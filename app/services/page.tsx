"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Briefcase, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ServicesPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", description: "", category: "", price: "", negotiable: true, delivery_days: "" });

  async function load() {
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    let request = db.from("services").select("id,owner_id,title,description,category,price,negotiable,delivery_days,status,created_at,profiles!services_owner_id_fkey(display_name,username,is_verified)").eq("status", "published");
    if (auth.user) request = db.from("services").select("id,owner_id,title,description,category,price,negotiable,delivery_days,status,created_at,profiles!services_owner_id_fkey(display_name,username,is_verified)").or("status.eq.published,owner_id.eq." + auth.user.id);
    const { data, error: e } = await request.order("created_at", { ascending: false }).limit(100);
    if (e) setError(e.message);
    setItems(data || []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { window.location.href = "/login?next=/services"; return; }
    setSaving(true); setError("");
    const { error: e2 } = await db.from("services").insert({
      owner_id: user.id, title: form.title.trim(), description: form.description.trim(),
      category: form.category.trim(), price: form.price ? Number(form.price) : null,
      negotiable: form.negotiable, delivery_days: form.delivery_days ? Number(form.delivery_days) : null,
      status: "published",
    });
    if (e2) setError(e2.message);
    else { setForm({ title: "", description: "", category: "", price: "", negotiable: true, delivery_days: "" }); setShowForm(false); await load(); }
    setSaving(false);
  }

  const filtered = items.filter((x) => [x.title, x.description, x.category, x.profiles?.display_name].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <div className="shell" style={{ maxWidth: 1100, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}>
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link>
    </header>
    <div className="card" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div><h1 style={{ margin: 0 }}>سوق الخدمات</h1><p className="muted">اكتشف خدمات المجتمع أو اعرض خدمتك.</p></div>
        <button className="btn" onClick={() => user ? setShowForm(!showForm) : window.location.assign("/login?next=/services")}><Plus size={16} style={{ verticalAlign: "middle" }} /> أضف خدمة</button>
      </div>
      <div style={{ position: "relative", marginTop: 12 }}><Search size={17} style={{ position: "absolute", right: 13, top: 13, color: "#888" }} /><input className="field" style={{ margin: 0, paddingRight: 40 }} placeholder="ابحث عن خدمة أو مقدم خدمة..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    </div>
    {showForm && <form className="card" onSubmit={createService} style={{ marginBottom: 18 }}>
      <h2 style={{ marginTop: 0 }}>إضافة خدمة جديدة</h2>
      <label>اسم الخدمة</label><input className="field" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <label>الوصف</label><textarea className="field" required rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
        <div><label>التصنيف</label><input className="field" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
        <div><label>السعر (اختياري)</label><input className="field" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
        <div><label>مدة التنفيذ بالأيام</label><input className="field" type="number" min="1" value={form.delivery_days} onChange={(e) => setForm({ ...form, delivery_days: e.target.value })} /></div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}><input type="checkbox" checked={form.negotiable} onChange={(e) => setForm({ ...form, negotiable: e.target.checked })} /> السعر قابل للتفاوض</label>
      {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
      <button className="btn" disabled={saving}>{saving ? "جارٍ الحفظ..." : "نشر الخدمة"}</button>
      <button type="button" className="btn secondary" style={{ marginRight: 8 }} onClick={() => setShowForm(false)}>إلغاء</button>
    </form>}
    {error && !showForm && <div className="card" style={{ color: "#ffb5b5" }}>{error}</div>}
    {loading ? <div className="card">جارٍ تحميل الخدمات...</div> : filtered.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>
      {filtered.map((x) => <article className="card" key={x.id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span className="pill">{x.category}</span>{x.status === "published" ? null : <span className="pill">قيد المراجعة</span>}</div>
        <h3>{x.title}</h3><p className="muted" style={{ lineHeight: 1.9, whiteSpace: "pre-wrap" }}>{x.description}</p>
        <div style={{ borderTop: "1px solid #292929", paddingTop: 12, display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <strong>{x.price == null ? "السعر حسب الاتفاق" : Number(x.price).toLocaleString("ar-EG") + " ج.م"}{x.negotiable ? " · قابل للتفاوض" : ""}</strong>
          <span className="muted">{x.profiles?.display_name || "مقدم خدمة"}</span>
        </div>
        {x.delivery_days && <p className="muted">مدة التنفيذ: {x.delivery_days} يوم</p>}
      </article>)}
    </div> : <div className="card" style={{ textAlign: "center", padding: 35 }}><Briefcase size={30} /><h3>لا توجد خدمات مطابقة</h3><p className="muted">كن أول من يعرض خدمة في فوركين.</p></div>}
  </div>;
}
