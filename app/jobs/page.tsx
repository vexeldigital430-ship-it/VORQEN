"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Briefcase, Search, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function JobsPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", organization: "", description: "", requirements: "", location: "", work_type: "full_time", salary_text: "", apply_url: "", deadline: "" });

  async function load() {
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    let request = db.from("jobs").select("id,owner_id,title,organization,description,requirements,location,work_type,salary_text,apply_url,deadline,status,created_at,profiles!jobs_owner_id_fkey(display_name,username)").eq("status", "published");
    if (auth.user) request = db.from("jobs").select("id,owner_id,title,organization,description,requirements,location,work_type,salary_text,apply_url,deadline,status,created_at,profiles!jobs_owner_id_fkey(display_name,username)").or("status.eq.published,owner_id.eq." + auth.user.id);
    const { data, error: e } = await request.order("created_at", { ascending: false }).limit(100);
    if (e) setError(e.message);
    setItems(data || []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function createJob(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { window.location.href = "/login?next=/jobs"; return; }
    setSaving(true); setError("");
    const { error: e2 } = await db.from("jobs").insert({
      owner_id: user.id, title: form.title.trim(), organization: form.organization.trim() || null,
      description: form.description.trim(), requirements: form.requirements.trim() || null,
      location: form.location.trim() || null, work_type: form.work_type,
      salary_text: form.salary_text.trim() || null, apply_url: form.apply_url.trim() || null,
      deadline: form.deadline || null, status: "pending",
    });
    if (e2) setError(e2.message);
    else { setForm({ title: "", organization: "", description: "", requirements: "", location: "", work_type: "full_time", salary_text: "", apply_url: "", deadline: "" }); setShowForm(false); await load(); }
    setSaving(false);
  }

  const filtered = items.filter((x) => [x.title, x.organization, x.description, x.location].join(" ").toLowerCase().includes(query.toLowerCase()));
  const workTypes: Record<string, string> = { full_time: "دوام كامل", part_time: "دوام جزئي", remote: "عن بُعد", contract: "تعاقد" };
  return <div className="shell" style={{ maxWidth: 1100, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <div className="card" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div><h1 style={{ margin: 0 }}>الوظائف والفرص</h1><p className="muted">اكتشف فرص العمل أو أضف فرصة جديدة للمجتمع.</p></div>
        <button className="btn" onClick={() => user ? setShowForm(!showForm) : window.location.assign("/login?next=/jobs")}><Plus size={16} style={{ verticalAlign: "middle" }} /> أضف فرصة</button>
      </div>
      <div style={{ position: "relative", marginTop: 12 }}><Search size={17} style={{ position: "absolute", right: 13, top: 13, color: "#888" }} /><input className="field" style={{ margin: 0, paddingRight: 40 }} placeholder="ابحث عن وظيفة أو شركة أو مدينة..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    </div>
    {showForm && <form className="card" onSubmit={createJob} style={{ marginBottom: 18 }}>
      <h2 style={{ marginTop: 0 }}>إضافة فرصة عمل</h2>
      <label>المسمى الوظيفي</label><input className="field" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <label>الشركة أو الجهة</label><input className="field" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
      <label>وصف الوظيفة</label><textarea className="field" rows={4} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <label>المتطلبات</label><textarea className="field" rows={3} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
        <div><label>الموقع</label><input className="field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
        <div><label>نوع العمل</label><select className="field" value={form.work_type} onChange={(e) => setForm({ ...form, work_type: e.target.value })}><option value="full_time">دوام كامل</option><option value="part_time">دوام جزئي</option><option value="remote">عن بُعد</option><option value="contract">تعاقد</option></select></div>
        <div><label>الراتب</label><input className="field" placeholder="حسب الاتفاق" value={form.salary_text} onChange={(e) => setForm({ ...form, salary_text: e.target.value })} /></div>
        <div><label>آخر موعد للتقديم</label><input className="field" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
      </div>
      <label>رابط التقديم (اختياري)</label><input className="field" type="url" placeholder="https://" value={form.apply_url} onChange={(e) => setForm({ ...form, apply_url: e.target.value })} />
      <p className="muted">سيتم إرسال الفرصة للمراجعة قبل نشرها.</p>
      {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
      <button className="btn" disabled={saving}>{saving ? "جارٍ الإرسال..." : "إرسال للمراجعة"}</button>
      <button type="button" className="btn secondary" style={{ marginRight: 8 }} onClick={() => setShowForm(false)}>إلغاء</button>
    </form>}
    {error && !showForm && <div className="card" style={{ color: "#ffb5b5" }}>{error}</div>}
    {loading ? <div className="card">جارٍ تحميل الفرص...</div> : filtered.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14 }}>
      {filtered.map((x) => <article className="card" key={x.id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span className="pill">{workTypes[x.work_type] || x.work_type}</span>{x.status === "pending" && <span className="pill">قيد المراجعة</span>}</div>
        <h3>{x.title}</h3><strong>{x.organization || "جهة غير محددة"}</strong>
        <p className="muted" style={{ lineHeight: 1.9, whiteSpace: "pre-wrap" }}>{x.description}</p>
        {x.requirements && <p style={{ fontSize: 13 }}><strong>المتطلبات:</strong> {x.requirements}</p>}
        <div className="muted">{x.location || "الموقع غير محدد"} · {x.salary_text || "الراتب حسب الاتفاق"}</div>
        {x.deadline && <p className="muted">آخر موعد: {new Date(x.deadline).toLocaleDateString("ar-EG")}</p>}
        {x.apply_url && x.status === "published" && <p><a href={x.apply_url} target="_blank" rel="noreferrer" className="btn secondary"><ExternalLink size={15} style={{ verticalAlign: "middle" }} /> التقديم</a></p>}
      </article>)}
    </div> : <div className="card" style={{ textAlign: "center", padding: 35 }}><Briefcase size={30} /><h3>لا توجد فرص مطابقة</h3><p className="muted">عد لاحقًا لمشاهدة الفرص الجديدة.</p></div>}
  </div>;
}
