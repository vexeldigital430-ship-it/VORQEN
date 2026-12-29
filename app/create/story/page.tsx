"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Images, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MAX_SIZE = 50 * 1024 * 1024;
const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];

export default function CreateStoryPage() {
  const db = useMemo(() => createClient(), []);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState("");
  const [user, setUser] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => { void db.auth.getUser().then(({ data }) => setUser(data.user)); }, [db]);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next: File | null) {
    setError(""); setSuccess("");
    if (!next) { setFile(null); return; }
    if (!allowed.includes(next.type)) { setError("نوع الملف غير مدعوم. اختار صورة أو فيديو."); return; }
    if (next.size > MAX_SIZE) { setError("الحد الأقصى لحجم القصة 50 ميجابايت."); return; }
    setFile(next);
  }

  async function publish() {
    if (!user) { window.location.href = "/login?next=/create/story"; return; }
    if (!file || busy) return;
    setBusy(true); setError(""); setSuccess("");
    let path = "";
    try {
      path = user.id + "/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const { error: uploadError } = await db.storage.from("story-media").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("تعذر رفع القصة: " + uploadError.message);
      const { data: publicFile } = db.storage.from("story-media").getPublicUrl(path);
      const { error: insertError } = await db.from("stories").insert({
        user_id: user.id,
        media_url: publicFile.publicUrl,
        media_path: path,
        media_type: file.type.startsWith("video/") ? "video" : "image",
        caption: caption.trim() || null,
      });
      if (insertError) throw new Error("تم رفع الملف لكن تعذر حفظ القصة: " + insertError.message);
      setFile(null); setCaption(""); setSuccess("تم نشر قصتك، وستختفي تلقائيًا بعد 24 ساعة.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء نشر القصة.");
      if (path) await db.storage.from("story-media").remove([path]);
    } finally { setBusy(false); }
  }

  return <main dir="rtl" style={{ minHeight: "100dvh", background: "#080808", color: "#f5f5f5", padding: "18px 14px 42px" }}>
    <div style={{ maxWidth: 980, margin: "0 auto" }}>
      <Link href="/create" style={{ color: "#aaa", display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none" }}><ArrowRight size={18}/> رجوع</Link>
      <header style={{ margin: "25px 0" }}><div style={{ display: "flex", alignItems: "center", gap: 10 }}><Images/><h1 style={{ margin: 0, fontSize: 28 }}>إنشاء قصة</h1></div><p style={{ color: "#999" }}>شارك صورة أو فيديو مع متابعيك — القصة تختفي بعد 24 ساعة.</p></header>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))", gap: 20 }}>
        <section style={{ minHeight: 500, background: "#111", border: "1px solid #292929", borderRadius: 20, padding: 16, display: "grid", placeItems: "center" }}>
          {preview ? file?.type.startsWith("video/") ? <video src={preview} controls playsInline style={{ width: "100%", maxHeight: 650, borderRadius: 14, background: "#000" }}/> : <img src={preview} alt="معاينة القصة" style={{ width: "100%", maxHeight: 650, objectFit: "contain", borderRadius: 14 }}/> :
            <label style={{ width: "100%", minHeight: 450, border: "1px dashed #555", borderRadius: 16, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: "#bbb", cursor: "pointer" }}><Upload size={34}/><strong>اختار صورة أو فيديو</strong><span style={{ fontSize: 13, color: "#777" }}>حتى 50 ميجابايت</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={e => choose(e.target.files?.[0] || null)} hidden/></label>}
        </section>
        <section style={{ background: "#111", border: "1px solid #292929", borderRadius: 20, padding: 20, alignSelf: "start" }}>
          <label style={{ display: "block", marginBottom: 9, fontWeight: 700 }}>نص القصة</label>
          <textarea value={caption} onChange={e => setCaption(e.target.value)} maxLength={180} placeholder="اكتب شيئًا عن لحظتك..." rows={5} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", background: "#080808", border: "1px solid #383838", borderRadius: 12, color: "white", padding: 13, font: "inherit" }}/>
          {file && <div style={{ display: "flex", alignItems: "center", gap: 8, padding: 12, background: "#1b1b1b", borderRadius: 10, marginTop: 15 }}><span style={{ flex: 1, overflowWrap: "anywhere", fontSize: 13 }}>{file.name}</span><button onClick={() => setFile(null)} aria-label="إزالة الملف" style={{ background: "transparent", border: 0, color: "#aaa" }}><X size={17}/></button></div>}
          {!user && <p style={{ color: "#999", fontSize: 13 }}>سجّل الدخول أولًا لنشر القصة.</p>}
          {error && <p role="alert" style={{ color: "#ffaaaa" }}>{error}</p>}
          {success && <p role="status" style={{ color: "#ddd" }}>{success} <Link href="/stories" style={{ color: "white" }}>عرض القصص</Link></p>}
          <button onClick={() => void publish()} disabled={!file || busy} style={{ width: "100%", marginTop: 18, border: 0, borderRadius: 12, padding: 14, background: "#f1f1f1", color: "#080808", fontWeight: 800, cursor: "pointer", opacity: !file || busy ? .5 : 1 }}>{busy ? "جارٍ الرفع والنشر..." : "نشر القصة"}</button>
        </section>
      </div>
    </div>
  </main>;
}
