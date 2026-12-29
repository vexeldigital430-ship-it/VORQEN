"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Rocket, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ProjectsPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", description: "", project_type: "startup", skills: "" });

  async function load() {
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    let request = db.from("projects").select("id,owner_id,title,description,project_type,skills_needed,status,created_at,profiles!projects_owner_id_fkey(display_name,username)").eq("status", "published");
    if (auth.user) request = db.from("projects").select("id,owner_id,title,description,project_type,skills_needed,status,created_at,profiles!projects_owner_id_fkey(display_name,username)").or("status.eq.published,owner_id.eq." + auth.user.id);
    const { data, error: e } = await request.order("created_at", { ascending: false }).limit(100);
    if (e) setError(e.message);
    setItems(data || []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { window.location.href = "/login?next=/projects"; return; }
    setSaving(true); setError("");
    const { error: e2 } = await db.from("projects").insert({
      owner_id: user.id, title: form.title.trim(), description: form.description.trim(),
      project_type: form.project_type,
      skills_needed: form.skills.split(",").map((x) => x.trim()).filter(Boolean),
      status: "pending",
    });
    if (e2) setError(e2.message);
    else { setForm({ title: "", description: "", project_type: "startup", skills: "" }); setShowForm(false); await load(); }
    setSaving(false);
  }

  const filtered = items.filter((x) => [x.title, x.description, ...(x.skills_needed || [])].join(" ").toLowerCase().includes(query.toLowerCase()));
  const projectTypes: Record<string, string> = { startup: "شركة ناشئة", collaboration: "تعاون مشترك", community: "مشروع مجتمعي", other: "أخرى" };
  return <div className="shell" style={{ maxWidth: 1100, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <div className="card" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div><h1 style={{ margin: 0 }}>المشاريع والتعاون</h1><p className="muted">اعرض فكرتك وابحث عن شركاء ومهارات تكمل فريقك.</p></div>
        <button className="btn" onClick={() => user ? setShowForm(!showForm) : window.location.assign("/login?next=/projects")}><Plus size={16} style={{ verticalAlign: "middle" }} /> أضف مشروعًا</button>
      </div>
      <div style={{ position: "relative", marginTop: 12 }}><Search size={17} style={{ position: "absolute", right: 13, top: 13, color: "#888" }} /><input className="field" style={{ margin: 0, paddingRight: 40 }} placeholder="ابحث عن مشروع أو مهارة..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    </div>
    {showForm && <form className="card" onSubmit={createProject} style={{ marginBottom: 18 }}>
      <h2 style={{ marginTop: 0 }}>إضافة مشروع جديد</h2>
      <label>اسم المشروع</label><input className="field" required maxLength={140} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <label>وصف المشروع والفكرة</label><textarea className="field" rows={5} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <label>نوع المشروع</label><select className="field" value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value })}><option value="startup">شركة ناشئة</option><option value="collaboration">تعاون مشترك</option><option value="community">مشروع مجتمعي</option><option value="other">أخرى</option></select>
      <label>المهارات المطلوبة (افصل بينها بفاصلة)</label><input className="field" placeholder="تصميم، برمجة، تسويق..." value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
      <p className="muted">سيتم إرسال المشروع للمراجعة قبل ظهوره للجميع.</p>
      {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
      <button className="btn" disabled={saving}>{saving ? "جارٍ الإرسال..." : "إرسال للمراجعة"}</button>
      <button type="button" className="btn secondary" style={{ marginRight: 8 }} onClick={() => setShowForm(false)}>إلغاء</button>
    </form>}
    {error && !showForm && <div className="card" style={{ color: "#ffb5b5" }}>{error}</div>}
    {loading ? <div className="card">جارٍ تحميل المشاريع...</div> : filtered.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14 }}>
      {filtered.map((x) => <article className="card" key={x.id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span className="pill">{projectTypes[x.project_type] || x.project_type}</span>{x.status === "pending" && <span className="pill">قيد المراجعة</span>}</div>
        <h3>{x.title}</h3><p className="muted" style={{ lineHeight: 1.9, whiteSpace: "pre-wrap" }}>{x.description}</p>
        {x.skills_needed?.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{x.skills_needed.map((skill: string) => <span className="pill" key={skill}>{skill}</span>)}</div>}
        <div className="muted" style={{ marginTop: 12 }}>بواسطة {x.profiles?.display_name || "عضو فوركين"}</div>
      </article>)}
    </div> : <div className="card" style={{ textAlign: "center", padding: 35 }}><Rocket size={30} /><h3>لا توجد مشاريع منشورة حاليًا</h3><p className="muted">شارك فكرتك وابحث عن فريقك.</p></div>}
  </div>;
}
