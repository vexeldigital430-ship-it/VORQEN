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
  avatar_url: string | null;
  cover_url: string | null;
  pronouns: string | null; category: string | null; contact_email: string | null; contact_phone: string | null;
  social_links: Record<string, string> | null;
  pinned_post_id: string | null;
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
  const [form, setForm] = useState({ display_name: "", username: "", bio: "", city: "", field: "", website: "", account_type: "personal", pronouns: "", category: "", contact_email: "", contact_phone: "", instagram: "", tiktok: "", youtube: "", pinned_post_id: "" });
  const [posts, setPosts] = useState<any[]>([]);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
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
        db.from("profiles").select("id,display_name,username,bio,city,field,website,account_type,is_verified,avatar_url,cover_url,pronouns,category,contact_email,contact_phone,social_links,pinned_post_id").eq("id", auth.user.id).maybeSingle(),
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
          pronouns: p.pronouns || "", category: p.category || "", contact_email: p.contact_email || "", contact_phone: p.contact_phone || "",
          instagram: p.social_links?.instagram || "", tiktok: p.social_links?.tiktok || "", youtube: p.social_links?.youtube || "", pinned_post_id: p.pinned_post_id || "",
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
    try {
      const username = form.username.trim().replace(/^@/, "").toLowerCase();
      if (username && !/^[a-z0-9_\.]{3,30}$/.test(username)) {
        throw new Error("اسم المستخدم يجب أن يكون من 3 إلى 30 حرفًا إنجليزيًا أو رقمًا أو _ أو نقطة.");
      }
      if (username) {
        const { data: duplicate, error: checkError } = await db.from("profiles").select("id").eq("username", username).neq("id", user.id).maybeSingle();
        if (checkError) throw new Error(checkError.message);
        if (duplicate) throw new Error("اسم المستخدم مستخدم بالفعل. اختر اسمًا آخر.");
      }

      const mediaUpdates: { avatar_url?: string; cover_url?: string } = {};
      const uploadImage = async (file: File, label: string) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("الصورة يجب أن تكون JPG أو PNG أو WEBP.");
        }
        if (file.size > 10 * 1024 * 1024) throw new Error("الحد الأقصى لحجم الصورة 10 ميجابايت.");
        const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = user.id + "/" + label + "-" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await db.storage.from("profile-media").upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error("تعذر رفع الصورة: " + uploadError.message);
        return db.storage.from("profile-media").getPublicUrl(path).data.publicUrl;
      };

      if (avatarFile) mediaUpdates.avatar_url = await uploadImage(avatarFile, "avatar");
      if (coverFile) mediaUpdates.cover_url = await uploadImage(coverFile, "cover");

      const { data, error: updateError } = await db.from("profiles").update({
        display_name: form.display_name.trim(),
        username: username || null,
        bio: form.bio.trim() || null,
        city: form.city.trim() || null,
        field: form.field.trim() || null,
        website: form.website.trim() || null,
        account_type: form.account_type,
        pronouns: form.pronouns.trim() || null, category: form.category.trim() || null,
        contact_email: form.contact_email.trim() || null, contact_phone: form.contact_phone.trim() || null,
        social_links: { instagram: form.instagram.trim(), tiktok: form.tiktok.trim(), youtube: form.youtube.trim() },
        pinned_post_id: form.pinned_post_id || null,
        ...mediaUpdates,
        updated_at: new Date().toISOString(),
      }).eq("id", user.id).select("id,display_name,username,bio,city,field,website,account_type,is_verified,avatar_url,cover_url,pronouns,category,contact_email,contact_phone,social_links,pinned_post_id").single();
      if (updateError) throw new Error("تعذر حفظ الملف الشخصي: " + updateError.message);
      setProfile(data as Profile);
      setAvatarFile(null);
      setCoverFile(null);
      setMessage("تم حفظ بيانات الملف الشخصي.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء حفظ الملف الشخصي.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="auth-wrap">جارٍ تحميل ملفك الشخصي...</main>;
  if (!user) return <main className="auth-wrap">يجب تسجيل الدخول أولًا.</main>;

  return <div className="shell" style={{ maxWidth: 920, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}>
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <Link href="/" className="navitem"><ArrowRight size={17} /> العودة للمنصة</Link>
    </header>
    <section className="card" style={{
      marginBottom: 18,
      backgroundImage: profile?.cover_url ? "linear-gradient(90deg,rgba(8,8,8,.88),rgba(8,8,8,.5)),url(" + profile.cover_url + ")" : undefined,
      backgroundSize: "cover",
      backgroundPosition: "center",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div className="avatar" style={{ width: 66, height: 66, fontSize: 25, overflow: "hidden", border: "2px solid #777" }}>
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="الصورة الشخصية" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (form.display_name?.[0] || "V")}
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{profile?.display_name || "ملفي الشخصي"}</h1>
          <p className="muted" style={{ margin: "4px 0" }}>{profile?.username ? "@" + profile.username : "أضف اسم مستخدم ليسهل العثور عليك"}</p>
        </div>
        {profile?.is_verified && <span className="pill"><BadgeCheck size={14} style={{ verticalAlign: "middle" }} /> حساب موثّق</span>}
      </div>
    </section>

    <form className="card" onSubmit={save}>
      <h2 style={{ marginTop: 0 }}>تعديل بيانات الملف الشخصي</h2>
      <label>الصورة الشخصية (JPG / PNG / WEBP — حتى 10 ميجابايت)</label>
      <input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setAvatarFile(e.target.files?.[0] || null)} />
      <label>صورة الغلاف (اختياري)</label>
      <input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} />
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
      <h3 style={{marginTop:22}}>المنشور المثبّت</h3>
      <select className="field" value={form.pinned_post_id} onChange={e=>change("pinned_post_id",e.target.value)}>
        <option value="">بدون منشور مثبّت</option>
        {posts.map(post=><option key={post.id} value={post.id}>{(post.body || "منشور وسائط").slice(0,80)}</option>)}
      </select>
      <h3 style={{marginTop:22}}>تفاصيل إضافية ووسائل التواصل</h3>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>
        <div><label>الضمائر (اختياري)</label><input className="field" maxLength={40} value={form.pronouns} onChange={e=>change("pronouns",e.target.value)} placeholder="مثال: هو / هي"/></div>
        <div><label>التصنيف أو التخصص</label><input className="field" maxLength={80} value={form.category} onChange={e=>change("category",e.target.value)} placeholder="صانع محتوى، مصمم، متجر..."/></div>
        <div><label>بريد التواصل</label><input className="field" type="email" maxLength={254} value={form.contact_email} onChange={e=>change("contact_email",e.target.value)}/></div>
        <div><label>رقم التواصل</label><input className="field" type="tel" maxLength={30} value={form.contact_phone} onChange={e=>change("contact_phone",e.target.value)}/></div>
        <div><label>رابط Instagram</label><input className="field" type="url" placeholder="https://" value={form.instagram} onChange={e=>change("instagram",e.target.value)}/></div>
        <div><label>رابط TikTok</label><input className="field" type="url" placeholder="https://" value={form.tiktok} onChange={e=>change("tiktok",e.target.value)}/></div>
        <div><label>رابط YouTube</label><input className="field" type="url" placeholder="https://" value={form.youtube} onChange={e=>change("youtube",e.target.value)}/></div>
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
