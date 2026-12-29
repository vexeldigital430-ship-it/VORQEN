"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clapperboard, Upload, X, Play } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MAX_SIZE = 200 * 1024 * 1024;
const allowed = ["video/mp4", "video/webm", "video/quicktime"];

export default function CreateVideoPage() {
  const db = useMemo(() => createClient(), []);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState("");
  const [user, setUser] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    void db.auth.getUser().then(({ data }) => setUser(data.user));
  }, [db]);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next: File | null) {
    setError(""); setSuccess("");
    if (!next) { setFile(null); return; }
    if (!allowed.includes(next.type)) { setError("اختار فيديو MP4 أو WebM أو MOV."); return; }
    if (next.size > MAX_SIZE) { setError("الحد الأقصى لحجم الفيديو 200 ميجابايت."); return; }
    setFile(next);
  }

  async function publish() {
    if (!user) { window.location.href = "/login?next=/create/video"; return; }
    if (!file || busy) return;
    setBusy(true); setError(""); setSuccess("");
    let uploadedPath = "";
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      uploadedPath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
      const { error: uploadError } = await db.storage.from("post-media").upload(uploadedPath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("تعذر رفع الفيديو: " + uploadError.message);
      const { data: publicFile } = db.storage.from("post-media").getPublicUrl(uploadedPath);
      const { error: insertError } = await db.from("posts").insert({
        author_id: user.id,
        body: caption.trim(),
        media: [{ url: publicFile.publicUrl, path: uploadedPath, mimeType: file.type, name: file.name }],
        post_type: "video",
        visibility: "public",
      });
      if (insertError) throw new Error("تم رفع الفيديو لكن تعذر نشره: " + insertError.message);
      setFile(null); setCaption("");
      setSuccess("تم نشر الفيديو بنجاح.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء نشر الفيديو.");
      if (uploadedPath) await db.storage.from("post-media").remove([uploadedPath]);
    } finally { setBusy(false); }
  }

  return <main dir="rtl" style={{ minHeight: "100dvh", background: "#080808", color: "#f5f5f5", padding: "18px 14px 42px" }}>
    <div style={{ maxWidth: 980, margin: "0 auto" }}>
      <Link href="/create" style={{ color: "#aaa", display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none" }}><ArrowRight size={18}/> رجوع</Link>
      <header style={{ margin: "25px 0" }}><div style={{ display: "flex", alignItems: "center", gap: 10 }}><Clapperboard/><h1 style={{ margin: 0, fontSize: 28 }}>إنشاء فيديو</h1></div><p style={{ color: "#999" }}>اختار فيديو من جهازك، راجعه، واكتب وصفه قبل النشر.</p></header>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,310px),1fr))", gap: 20 }}>
        <section style={{ minHeight: 440, background: "#111", border: "1px solid #292929", borderRadius: 20, padding: 16, display: "grid", placeItems: "center" }}>
          {preview ? <video src={preview} controls playsInline style={{ width: "100%", maxHeight: 620, borderRadius: 14, background: "#000" }}/> :
            <label style={{ width: "100%", minHeight: 390, border: "1px dashed #555", borderRadius: 16, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: "#bbb", cursor: "pointer" }}><Upload size={34}/><strong>اختار فيديو</strong><span style={{ fontSize: 13, color: "#777" }}>MP4 أو WebM أو MOV — حتى 200 ميجابايت</span><input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e => choose(e.target.files?.[0] || null)} hidden/></label>}
        </section>
        <section style={{ background: "#111", border: "1px solid #292929", borderRadius: 20, padding: 20, alignSelf: "start" }}>
          <label style={{ display: "block", marginBottom: 9, fontWeight: 700 }}>وصف الفيديو</label>
          <textarea value={caption} onChange={e => setCaption(e.target.value)} maxLength={2200} placeholder="اكتب وصفًا أو هاشتاجات..." rows={7} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", background: "#080808", border: "1px solid #383838", borderRadius: 12, color: "white", padding: 13, font: "inherit" }}/>
          <div style={{ color: "#777", textAlign: "left", fontSize: 12, marginTop: 6 }}>{caption.length}/2200</div>
          {file && <div style={{ display: "flex", alignItems: "center", gap: 8, padding: 12, background: "#1b1b1b", borderRadius: 10, marginTop: 15 }}><Play size={16}/><span style={{ flex: 1, overflowWrap: "anywhere", fontSize: 13 }}>{file.name}</span><button onClick={() => setFile(null)} aria-label="إزالة الفيديو" style={{ background: "transparent", border: 0, color: "#aaa" }}><X size={17}/></button></div>}
          {!user && <p style={{ color: "#999", fontSize: 13 }}>سجّل الدخول أولًا لنشر الفيديو.</p>}
          {error && <p role="alert" style={{ color: "#ffaaaa" }}>{error}</p>}
          {success && <p role="status" style={{ color: "#ddd" }}>{success} <Link href="/videos" style={{ color: "white" }}>شاهد الفيديوهات</Link></p>}
          <button onClick={() => void publish()} disabled={!file || busy} style={{ width: "100%", marginTop: 18, border: 0, borderRadius: 12, padding: 14, background: "#f1f1f1", color: "#080808", fontWeight: 800, cursor: "pointer", opacity: !file || busy ? .5 : 1 }}>{busy ? "جارٍ الرفع والنشر..." : "نشر الفيديو"}</button>
        </section>
      </div>
    </div>
  </main>;
}
