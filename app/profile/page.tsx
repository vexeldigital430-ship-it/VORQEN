"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Save, UserRound, MapPin, Briefcase, Globe, BadgeCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  display_name: string;
  username: string | null;
  bio: string | null;
  city: string | null;
  field: string | null;
  website: string | null;
  account_type: string;
  is_verified: boolean;
};

const accountTypes = [
  ["personal", "حساب شخصي"],
  ["business", "نشاط تجاري"],
  ["company", "شركة"],
  ["provider", "مقدم خدمات"],
  ["freelancer", "مستقل"],
];

export default function ProfilePage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState({ display_name: "", username: "", bio: "", city: "", field: "", website: "", account_type: "personal" });
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) { window.location.href = "/login?next=/profile"; return; }
      setUser(auth.user);
      const [{ data: p, error: profileError }, { data: ownPosts }] = await Promise.all([
        db.from("profiles").select("id,display_name,username,bio,city,field,website,account_type,is_verified").eq("id", auth.user.id).maybeSingle(),
        db.from("posts").select("id,body,created_at").eq("author_id", auth.user.id).order("created_at", { ascending: false }).limit(20),
      ]);
      if (profileError) setError(profileError.message);
      if (p) {
        setProfile(p as Profile);
        setForm({
          display_name: p.display_name || "",
          username: p.username || "",
          bio: p.bio || "",
          city: p.city || "",
          field: p.field || "",
          website: p.website || "",
          account_type: p.account_type || "personal",
        });
      }
      setPosts(ownPosts || []);
      setLoading(false);
    }
    void load();
  }, [db]);

  function change(key: keyof typeof form, value: string) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true); setError(""); setMessage("");
    const username = form.username.trim().replace(/^@/, "").toLowerCase();
    if (username && !/^[a-z0-9_\.]{3,30}$/.test(username)) {
      setError("اسم المستخدم يجب أن يكون من 3 إلى 30 حرفًا إنجليزيًا أو رقمًا أو _ أو نقطة.");
      setSaving(false); return;
    }
    if (username) {
      const { data: duplicate, error: checkError } = await db.from("profiles").select("id").eq("username", username).neq("id", user.id).maybeSingle();
      if (checkError) { setError(checkError.message); setSaving(false); return; }
      if (duplicate) { setError("اسم المستخدم مستخدم بالفعل. اختر اسمًا آخر."); setSaving(false); return; }
    }
    const { data, error: updateError } = await db.from("profiles").update({
      display_name: form.display_name.trim(),
      username: username || null,
      bio: form.bio.trim() || null,
      city: form.city.trim() || null,
      field: form.field.trim() || null,
      website: form.website.trim() || null,
      account_type: form.account_type,
      updated_at: new Date().toISOString(),
    }).eq("id", user.id).select("id,display_name,username,bio,city,field,website,account_type,is_verified").single();
    if (updateError) setError("تعذر حفظ الملف الشخصي: " + updateError.message);
    else { setProfile(data as Profile); setMessage("تم حفظ بيانات الملف الشخصي."); }
    setSaving(false);
  }

  if (loading) return <main className="auth-wrap">جارٍ تحميل ملفك الشخصي...</main>;
  if (!user) return <main className="auth-wrap">يجب تسجيل الدخول أولًا.</main>;

  return <div className="shell" style={{ maxWidth: 920, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}>
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <Link href="/" className="navitem"><ArrowRight size={17} /> العودة للمنصة</Link>
    </header>
    <section className="card" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div className="avatar" style={{ width: 66, height: 66, fontSize: 25 }}>{form.display_name?.[0] || "V"}</div>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{profile?.display_name || "ملفي الشخصي"}</h1>
          <p className="muted" style={{ margin: "4px 0" }}>{profile?.username ? "@" + profile.username : "أضف اسم مستخدم ليسهل العثور عليك"}</p>
        </div>
        {profile?.is_verified && <span className="pill"><BadgeCheck size={14} style={{ verticalAlign: "middle" }} /> حساب موثّق</span>}
      </div>
    </section>

    <form className="card" onSubmit={save}>
      <h2 style={{ marginTop: 0 }}>تعديل بيانات الملف الشخصي</h2>
      <label>الاسم الظاهر</label>
      <input className="field" required maxLength={80} value={form.display_name} onChange={(e) => change("display_name", e.target.value)} />
      <label>اسم المستخدم</label>
      <input className="field" maxLength={30} placeholder="مثال: vorqen_user" value={form.username} onChange={(e) => change("username", e.target.value)} />
      <label>نبذة عنك</label>
      <textarea className="field" rows={4} maxLength={500} placeholder="اكتب نبذة قصيرة..." value={form.bio} onChange={(e) => change("bio", e.target.value)} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
        <div><label><MapPin size={14} style={{ verticalAlign: "middle" }} /> المدينة</label><input className="field" value={form.city} onChange={(e) => change("city", e.target.value)} /></div>
        <div><label><Briefcase size={14} style={{ verticalAlign: "middle" }} /> المجال</label><input className="field" value={form.field} onChange={(e) => change("field", e.target.value)} /></div>
        <div><label><Globe size={14} style={{ verticalAlign: "middle" }} /> الموقع الإلكتروني</label><input className="field" type="url" placeholder="https://" value={form.website} onChange={(e) => change("website", e.target.value)} /></div>
        <div><label><UserRound size={14} style={{ verticalAlign: "middle" }} /> نوع الحساب</label>
          <select className="field" value={form.account_type} onChange={(e) => change("account_type", e.target.value)}>
            {accountTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
      </div>
      {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#d7d7d7" }}>{message}</p>}
      <button className="btn" type="submit" disabled={saving}><Save size={16} style={{ verticalAlign: "middle" }} /> {saving ? "جارٍ الحفظ..." : "حفظ التغييرات"}</button>
    </form>

    <section className="card" style={{ marginTop: 18 }}>
      <h2 style={{ marginTop: 0 }}>منشوراتي ({posts.length})</h2>
      {posts.length ? posts.map((post) => <article className="trend" key={post.id}>
        <p style={{ whiteSpace: "pre-wrap", margin: "0 0 7px" }}>{post.body || "منشور وسائط"}</p>
        <span className="muted">{new Date(post.created_at).toLocaleString("ar-EG")}</span>
      </article>) : <p className="muted">لم تنشر أي منشورات بعد.</p>}
    </section>
  </div>;
}
