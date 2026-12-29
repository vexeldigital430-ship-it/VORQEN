"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Trash2, RefreshCw, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Story = {
  id: string;
  user_id: string;
  media_url: string;
  media_path: string;
  media_type: "image" | "video";
  caption: string | null;
  created_at: string;
  expires_at: string;
  profiles?: { display_name?: string; username?: string | null; avatar_url?: string | null } | null;
  story_views?: { count: number }[];
};

export default function StoriesPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    const { data, error: loadError } = await db
      .from("stories")
      .select("id,user_id,media_url,media_path,media_type,caption,created_at,expires_at,profiles!stories_user_id_fkey(display_name,username,avatar_url),story_views(count)")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(100);
    if (loadError) setError("تعذر تحميل القصص: " + loadError.message);
    setStories((data || []) as Story[]);
    setLoading(false);
  }, [db]);

  useEffect(() => { void load(); }, [load]);

  async function publish() {
    if (!user) { window.location.href = "/login"; return; }
    if (!file || posting) return;
    setPosting(true);
    setError("");
    setMessage("");
    try {
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
      if (!allowed.includes(file.type)) throw new Error("نوع الملف غير مدعوم.");
      if (file.size > 50 * 1024 * 1024) throw new Error("الحد الأقصى لحجم القصة 50 ميجابايت.");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = user.id + "/" + crypto.randomUUID() + "-" + safeName;
      const { error: uploadError } = await db.storage.from("story-media").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("تعذر رفع القصة: " + uploadError.message);
      const { data: publicData } = db.storage.from("story-media").getPublicUrl(path);
      const { error: insertError } = await db.from("stories").insert({
        user_id: user.id,
        media_url: publicData.publicUrl,
        media_path: path,
        media_type: file.type.startsWith("video/") ? "video" : "image",
        caption: caption.trim() || null,
      });
      if (insertError) throw new Error("تم رفع الملف لكن تعذر حفظ القصة: " + insertError.message);
      setFile(null);
      setCaption("");
      setMessage("تم نشر قصتك، وستختفي تلقائيًا بعد 24 ساعة.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء نشر القصة.");
    } finally {
      setPosting(false);
    }
  }

  async function recordView(story: Story) {
    if (!user || story.user_id === user.id) return;
    await db.from("story_views").upsert({ story_id: story.id, viewer_id: user.id }, { onConflict: "story_id,viewer_id", ignoreDuplicates: true });
  }

  async function removeStory(story: Story) {
    if (!user || story.user_id !== user.id) return;
    const { error: deleteError } = await db.from("stories").delete().eq("id", story.id).eq("user_id", user.id);
    if (deleteError) { setError("تعذر حذف القصة: " + deleteError.message); return; }
    await db.storage.from("story-media").remove([story.media_path]);
    setStories((old) => old.filter((item) => item.id !== story.id));
  }

  return (
    <main dir="rtl" style={{ minHeight: "100vh", background: "#080808", color: "#f5f5f5", padding: "28px 16px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <Link href="/" style={{ color: "#bbb", display: "inline-flex", gap: 8, alignItems: "center", textDecoration: "none", marginBottom: 24 }}>
          <ArrowRight size={18} /> العودة للرئيسية
        </Link>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 22 }}>
          <div><h1 style={{ fontSize: 28, margin: 0 }}>قصص VORQEN</h1><p style={{ color: "#999", margin: "8px 0 0" }}>شارك لحظاتك مع المجتمع — القصة تختفي بعد 24 ساعة.</p></div>
          <button onClick={() => void load()} aria-label="تحديث القصص" style={{ background: "#171717", border: "1px solid #333", color: "white", borderRadius: 12, padding: 12, cursor: "pointer" }}><RefreshCw size={18} /></button>
        </header>

        <section style={{ background: "#111", border: "1px solid #292929", borderRadius: 18, padding: 18, marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 14px" }}>أضف قصة جديدة</h2>
          {!user ? <p style={{ color: "#aaa" }}>سجّل الدخول لإضافة قصة.</p> : <>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(e) => setFile(e.target.files?.[0] || null)} style={{ display: "block", marginBottom: 12, color: "#bbb", maxWidth: "100%" }} />
            <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={180} placeholder="اكتب وصفًا قصيرًا (اختياري)" style={{ width: "100%", boxSizing: "border-box", background: "#080808", border: "1px solid #333", borderRadius: 12, color: "white", padding: 13, marginBottom: 12 }} />
            <button disabled={!file || posting} onClick={() => void publish()} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#f2f2f2", color: "#080808", border: 0, borderRadius: 12, padding: "11px 18px", fontWeight: 700, cursor: "pointer", opacity: !file || posting ? .5 : 1 }}>
              <Plus size={17} /> {posting ? "جارٍ النشر..." : "نشر القصة"}
            </button>
            <span style={{ color: "#777", fontSize: 12, marginRight: 10 }}>صورة أو فيديو، حتى 50 ميجابايت.</span>
          </>}
        </section>

        {error && <p role="alert" style={{ color: "#ffaaaa" }}>{error}</p>}
        {message && <p role="status" style={{ color: "#ccc" }}>{message}</p>}
        {loading ? <p style={{ color: "#aaa" }}>جارٍ تحميل القصص...</p> : stories.length === 0 ? <div style={{ border: "1px dashed #333", borderRadius: 18, padding: 32, textAlign: "center", color: "#888" }}>لا توجد قصص نشطة حاليًا. كن أول من يشارك قصة.</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: 14 }}>
            {stories.map((story) => <article key={story.id} style={{ background: "#111", border: "1px solid #292929", borderRadius: 16, overflow: "hidden" }}>
              <div onClick={() => void recordView(story)} style={{ height: 320, background: "#000", display: "grid", placeItems: "center", cursor: "pointer" }}>
                {story.media_type === "video" ? <video src={story.media_url} controls playsInline style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <img src={story.media_url} alt={story.caption || "قصة"} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
              </div>
              <div style={{ padding: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {story.profiles?.avatar_url ? <img src={story.profiles.avatar_url} alt="" style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover" }} /> : <span className="avatar" style={{ width: 28, height: 28 }}>{story.profiles?.display_name?.[0] || "V"}</span>}
                  <strong>{story.profiles?.display_name || "عضو فوركين"}</strong>
                </div>
                {story.profiles?.username && <span style={{ color: "#888", marginRight: 6 }}>@{story.profiles.username}</span>}
                {story.caption && <p style={{ color: "#ddd", margin: "8px 0" }}>{story.caption}</p>}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#888", fontSize: 12 }}>
                  <span><Clock3 size={13} style={{ verticalAlign: "middle" }} /> تنتهي {new Date(story.expires_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</span>
                  {user?.id === story.user_id && <span style={{ color: "#aaa" }}>المشاهدات: {story.story_views?.[0]?.count ?? 0}</span>}
                  {user?.id === story.user_id && <button onClick={() => void removeStory(story)} aria-label="حذف قصتي" style={{ background: "transparent", color: "#aaa", border: 0, cursor: "pointer" }}><Trash2 size={16} /></button>}
                </div>
              </div>
            </article>)}
          </div>
        )}
      </div>
    </main>
  );
}
