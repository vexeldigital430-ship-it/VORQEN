"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Home, Compass, Briefcase, GraduationCap, Users, MessageCircle, Bell,
  Bookmark, Plus, Search, Heart, MessageSquare, Share2, Grid3X3, Settings,
  Video, HandHeart, Send, LogOut, UserRound, RefreshCw, Rocket, Flag,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Row = Record<string, any>;
type Post = Row & {
  id: string;
  body: string | null;
  created_at: string;
  author_id: string;
  profiles?: { display_name?: string; username?: string | null; avatar_url?: string | null; is_verified?: boolean } | null;
  reactions?: { count: number }[];
  comments?: { count: number }[];
  media?: { url?: string; path?: string; mimeType?: string; name?: string }[];
};
type Comment = Row & { id: string; body: string; created_at: string; profiles?: { display_name?: string } | null };

const links = [
  ["الرئيسية", Home, "/"],
  ["استكشف", Compass, "#discover"],
  ["الفيديوهات", Video, "/videos"],
  ["القصص", Plus, "/stories"],
  ["الخدمات", Briefcase, "/services"],
  ["الفرص", Grid3X3, "/jobs"],
  ["المشاريع", Rocket, "/projects"],
  ["التعليم", GraduationCap, "#learn"],
  ["المجتمعات", Users, "#communities"],
  ["المساعدات", HandHeart, "#help"],
  ["الرسائل", MessageCircle, "/messages"],
  ["الإشعارات", Bell, "/notifications"],
  ["المحفوظات", Bookmark, "/saved"],
] as const;

export default function HomePage() {
  const db = useMemo(() => createClient(), []);
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; type: string; name: string }[]>([]);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [myReactions, setMyReactions] = useState<Record<string, string>>({});
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [feedMode, setFeedMode] = useState<"all" | "following">("all");
  const [saved, setSaved] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth } = await db.auth.getUser();
    const currentUser = auth.user;
    setUser(currentUser);
    if (currentUser) {
      const [{ data: p }, { data: reactions }, { data: savedRows }, { data: follows }] = await Promise.all([
        db.from("profiles").select("id,display_name,username,avatar_url,account_type,is_verified").eq("id", currentUser.id).maybeSingle(),
        db.from("reactions").select("post_id,reaction_type").eq("user_id", currentUser.id),
        db.from("saved_posts").select("post_id").eq("user_id", currentUser.id),
        db.from("follows").select("following_id").eq("follower_id", currentUser.id),
      ]);
      setProfile(p);
      setMyReactions(Object.fromEntries((reactions || []).map((r: any) => [r.post_id, r.reaction_type])));
      setSaved((savedRows || []).map((r: any) => r.post_id));
      setFollowingIds((follows || []).map((r: any) => r.following_id));
    } else {
      setProfile(null);
      setMyReactions({});
      setSaved([]);
      setFollowingIds([]);
    }
    const { data, error: feedError } = await db
      .from("posts")
      .select("id,body,media,post_type,created_at,author_id,profiles!posts_author_id_fkey(display_name,username,avatar_url,is_verified),reactions(count),comments(count)")
      .order("created_at", { ascending: false })
      .limit(40);
    if (feedError) setError("تعذر تحميل المنشورات: " + feedError.message);
    setPosts((data || []) as Post[]);
    setLoading(false);
  }, [db]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const next = selectedFiles.map((file) => ({ url: URL.createObjectURL(file), type: file.type, name: file.name }));
    setPreviews(next);
    return () => next.forEach((item) => URL.revokeObjectURL(item.url));
  }, [selectedFiles]);

  async function publish() {
    if (!user) { window.location.href = "/login"; return; }
    if ((!text.trim() && !selectedFiles.length) || publishing) return;
    setPublishing(true);
    setError("");
    const uploaded: { url: string; path: string; mimeType: string; name: string }[] = [];
    try {
      for (const file of selectedFiles) {
        const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
        if (!allowed.includes(file.type)) throw new Error("نوع الملف غير مدعوم: " + file.name);
        if (file.size > 50 * 1024 * 1024) throw new Error("حجم الملف أكبر من 50 ميجابايت: " + file.name);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = user.id + "/" + crypto.randomUUID() + "-" + safeName;
        const { error: uploadError } = await db.storage.from("post-media").upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error("تعذر رفع " + file.name + ": " + uploadError.message);
        const { data: publicData } = db.storage.from("post-media").getPublicUrl(path);
        uploaded.push({ url: publicData.publicUrl, path, mimeType: file.type, name: file.name });
      }
      const postType = uploaded.some((item) => item.mimeType.startsWith("video/")) ? "video" : uploaded.length ? "image" : "general";
      const { error: insertError } = await db.from("posts").insert({
        author_id: user.id,
        body: text.trim(),
        media: uploaded,
        post_type: postType,
        visibility: "public",
      });
      if (insertError) throw new Error("تم رفع الوسائط لكن تعذر حفظ المنشور: " + insertError.message);
      setText("");
      setSelectedFiles([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء نشر المنشور.");
    } finally {
      setPublishing(false);
    }
  }

  async function toggleReaction(post: Post) {
    if (!user) { window.location.href = "/login"; return; }
    if (busy) return;
    setBusy(post.id);
    const existing = myReactions[post.id];
    const result = existing
      ? await db.from("reactions").delete().eq("post_id", post.id).eq("user_id", user.id)
      : await db.from("reactions").insert({ post_id: post.id, user_id: user.id, reaction_type: "like" });
    if (result.error) setError("تعذر تسجيل التفاعل: " + result.error.message);
    else {
      setMyReactions((old) => {
        const next = { ...old };
        if (existing) delete next[post.id]; else next[post.id] = "like";
        return next;
      });
      setPosts((old) => old.map((p) => p.id === post.id
        ? { ...p, reactions: [{ count: Math.max(0, (p.reactions?.[0]?.count || 0) + (existing ? -1 : 1)) }] }
        : p));
    }
    setBusy(null);
  }

  async function toggleSaved(post: Post) {
    if (!user) { window.location.href = "/login"; return; }
    if (busy) return;
    setBusy(post.id);
    const exists = saved.includes(post.id);
    const result = exists
      ? await db.from("saved_posts").delete().eq("post_id", post.id).eq("user_id", user.id)
      : await db.from("saved_posts").insert({ post_id: post.id, user_id: user.id });
    if (result.error) setError("تعذر حفظ المنشور: " + result.error.message);
    else setSaved((old) => exists ? old.filter((id) => id !== post.id) : [...old, post.id]);
    setBusy(null);
  }

  async function reportPost(post: Post) {
    if (!user) { window.location.href = "/login"; return; }
    const reason = window.prompt("ما سبب الإبلاغ عن هذا المنشور؟");
    if (!reason?.trim()) return;
    const { error: reportError } = await db.from("reports").insert({
      reporter_id: user.id,
      target_type: "post",
      target_id: post.id,
      reason: reason.trim().slice(0, 120),
    });
    if (reportError) setError("تعذر إرسال البلاغ: " + reportError.message);
    else setError("تم إرسال البلاغ للإدارة لمراجعته.");
  }

  async function showComments(postId: string) {
    if (openComments === postId) { setOpenComments(null); return; }
    setOpenComments(postId);
    if (comments[postId]) return;
    const { data, error: commentsError } = await db.from("comments")
      .select("id,body,created_at,author_id,profiles!comments_author_id_fkey(display_name,username)")
      .eq("post_id", postId).order("created_at", { ascending: true }).limit(100);
    if (commentsError) setError("تعذر تحميل التعليقات: " + commentsError.message);
    setComments((old) => ({ ...old, [postId]: (data || []) as Comment[] }));
  }

  async function addComment(post: Post) {
    if (!user) { window.location.href = "/login"; return; }
    const body = (commentDraft[post.id] || "").trim();
    if (!body || busy) return;
    setBusy(post.id);
    const { data, error: commentError } = await db.from("comments")
      .insert({ post_id: post.id, author_id: user.id, body })
      .select("id,body,created_at,author_id,profiles!comments_author_id_fkey(display_name,username)")
      .single();
    if (commentError) setError("تعذر إضافة التعليق: " + commentError.message);
    else {
      setComments((old) => ({ ...old, [post.id]: [...(old[post.id] || []), data as Comment] }));
      setCommentDraft((old) => ({ ...old, [post.id]: "" }));
      setPosts((old) => old.map((p) => p.id === post.id
        ? { ...p, comments: [{ count: (p.comments?.[0]?.count || 0) + 1 }] }
        : p));
    }
    setBusy(null);
  }

  async function signOut() {
    await db.auth.signOut();
    window.location.href = "/login";
  }

  const visiblePosts = posts.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || (p.body || "").toLowerCase().includes(q)
      || (p.profiles?.display_name || "").toLowerCase().includes(q)
      || (p.profiles?.username || "").toLowerCase().includes(q);
    const matchesFeed = feedMode === "all" || p.author_id === user?.id || followingIds.includes(p.author_id);
    return matchesSearch && matchesFeed;
  });

  return <>
    <header className="topbar">
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <div style={{ position: "relative" }}>
        <Search size={17} style={{ position: "absolute", right: 14, top: 13, color: "#888" }} />
        <input className="search" placeholder="ابحث في المنشورات والأشخاص..." value={search}
          onChange={(e) => setSearch(e.target.value)} style={{ paddingRight: 42 }} />
      </div>
      <div className="top-actions">
        <Link href="/notifications" aria-label="الإشعارات"><Bell size={19} /></Link>
        <Link href="/messages" aria-label="الرسائل"><MessageCircle size={19} /></Link>
        {user ? <><Link href="/profile" className="avatar" title="الملف الشخصي" style={{ overflow: "hidden" }}>{profile?.avatar_url ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : ((profile?.display_name || user.email || "V")[0])}</Link><button className="btn secondary" onClick={signOut} title="تسجيل الخروج"><LogOut size={16} /></button></> : <Link className="btn" href="/login">دخول</Link>}
      </div>
    </header>

    <div className="shell"><div className="layout">
      <aside className="side">
        {links.map(([label, Icon, href], i) => <Link key={label} href={href} className={"navitem " + (!i ? "active" : "")}><Icon size={19} />{label}</Link>)}
        <div className="section-label">مساحة العمل</div>
        <Link href="/create" className="navitem"><Plus size={19} />إنشاء محتوى</Link>
        <Link href="/profile" className="navitem"><UserRound size={19} />ملفي الشخصي</Link>
        <Link href="/admin" className="navitem"><Settings size={19} />لوحة الإدارة</Link>
      </aside>

      <main className="feed">
        <section className="card"><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><Link href="/stories" className="stories" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", textDecoration: "none", color: "inherit", flex: 1 }}><div><strong>قصص المجتمع</strong><div className="muted" style={{ marginTop: 5 }}>شاهد القصص وشارك لحظاتك</div></div></Link><Link href="/create/story" className="btn secondary"><Plus size={16} /> أضف قصة</Link><Link href="/create/video" className="btn secondary"><Video size={16} /> أنشئ فيديو</Link></div></section>

        <section className="card">
          <div className="composer">
            <div className="avatar">{profile?.display_name?.[0] || "V"}</div>
            <textarea aria-label="اكتب منشورك" placeholder={user ? "بماذا تفكر؟ شارك المجتمع..." : "سجّل الدخول وشارك أفكارك..."}
              value={text} onChange={(e) => setText(e.target.value)} rows={2}
              style={{ flex: 1, resize: "vertical", minWidth: 0, background: "#1a1a1a", border: "1px solid #303030", borderRadius: 16, padding: 13, color: "white", outline: "none" }} />
            <button className="btn" onClick={publish} disabled={publishing || (!text.trim() && !selectedFiles.length)}>{publishing ? "جارٍ النشر..." : "نشر"}</button>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 14, color: "#aaa", fontSize: 13, flexWrap: "wrap", alignItems: "center" }}>
            <label className="btn secondary" style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <Plus size={15} /> إضافة صور أو فيديو
              <input aria-label="اختيار صور أو فيديو" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" multiple
                onChange={(e) => setSelectedFiles(Array.from(e.target.files || []).slice(0, 5))}
                style={{ display: "none" }} />
            </label>
            <span className="muted">حتى 5 ملفات، 50 ميجابايت للملف</span>
            <span><Briefcase size={15} style={{ verticalAlign: "middle" }} /> فرصة</span>
          </div>
          {!!previews.length && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 10, marginTop: 14 }}>
            {previews.map((item, i) => <div key={item.url} style={{ position: "relative", minWidth: 0 }}>
              {item.type.startsWith("video/") ? <video src={item.url} controls style={{ width: "100%", maxHeight: 150, borderRadius: 12, background: "#000" }} /> : <img src={item.url} alt={item.name} style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 12 }} />}
              <button type="button" className="btn secondary" onClick={() => setSelectedFiles((old) => old.filter((_, index) => index !== i))} style={{ marginTop: 5, width: "100%" }}>إزالة</button>
            </div>)}
          </div>}
        </section>

        <div className="card" style={{ display: "flex", gap: 8 }}>
          <button className={"btn " + (feedMode === "all" ? "" : "secondary")} onClick={() => setFeedMode("all")}>لك</button>
          <button className={"btn " + (feedMode === "following" ? "" : "secondary")} onClick={() => setFeedMode("following")}>المتابَعون</button>
        </div>
        {error && <div className="card" role="alert" style={{ color: "#ffb5b5" }}>{error}</div>}
        {loading ? <div className="card">جارٍ تحميل المنشورات...</div> : visiblePosts.length ? visiblePosts.map((p) => (
          <article className="card" key={p.id}>
            <div className="post-head">
              <div className="avatar" style={{ overflow: "hidden" }}>
                {p.profiles?.avatar_url ? <img src={p.profiles.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (p.profiles?.display_name?.[0] || "V")}
              </div>
              <div className="post-meta">
                {p.profiles?.username ? <Link href={"/u/" + encodeURIComponent(p.profiles.username)}><strong>{p.profiles?.display_name || "عضو فوركين"}</strong></Link> : <strong>{p.profiles?.display_name || "عضو فوركين"}</strong>}
                <div className="muted">{p.profiles?.username ? "@" + p.profiles.username + " · " : ""}{new Date(p.created_at).toLocaleString("ar-EG")}</div>
              </div>
              {p.profiles?.is_verified && <span className="pill">موثّق</span>}
            </div>
            {p.body && <p className="post-body" style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>}
            {!!p.media?.length && <div style={{ display: "grid", gap: 10, margin: "14px 0" }}>
              {p.media.map((item, index) => item.mimeType?.startsWith("video/") ? (
                <video key={item.path || index} src={item.url} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 520, borderRadius: 14, background: "#000" }} />
              ) : (
                <img key={item.path || index} src={item.url} alt={item.name || "وسائط المنشور"} loading="lazy" style={{ width: "100%", maxHeight: 520, objectFit: "contain", borderRadius: 14, background: "#080808" }} />
              ))}
            </div>}
            <div className="post-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <button className="btn secondary" disabled={busy === p.id} onClick={() => void toggleReaction(p)} style={{ color: myReactions[p.id] ? "#fff" : "#aaa", borderColor: myReactions[p.id] ? "#777" : "#333" }}>
                <Heart size={16} fill={myReactions[p.id] ? "currentColor" : "none"} style={{ verticalAlign: "middle" }} /> {myReactions[p.id] ? "أعجبني" : "إعجاب"} · {p.reactions?.[0]?.count || 0}
              </button>
              <button className="btn secondary" onClick={() => void showComments(p.id)}>
                <MessageSquare size={16} style={{ verticalAlign: "middle" }} /> تعليق · {p.comments?.[0]?.count || 0}
              </button>
              <button className="btn secondary" onClick={() => void toggleSaved(p)} disabled={busy === p.id}>
                <Bookmark size={16} fill={saved.includes(p.id) ? "currentColor" : "none"} style={{ verticalAlign: "middle" }} /> {saved.includes(p.id) ? "محفوظ" : "حفظ"}
              </button>
              <button className="btn secondary" onClick={() => { void navigator.clipboard?.writeText(window.location.origin + "/?post=" + p.id); }}><Share2 size={16} style={{ verticalAlign: "middle" }} /> مشاركة</button>
              <button className="btn secondary" onClick={() => void reportPost(p)}><Flag size={16} style={{ verticalAlign: "middle" }} /> إبلاغ</button>
            </div>
            {openComments === p.id && <section style={{ marginTop: 15, borderTop: "1px solid #292929", paddingTop: 14 }}>
              <strong>التعليقات</strong>
              {(comments[p.id] || []).map((c) => <div className="trend" key={c.id}><strong>{c.profiles?.display_name || "عضو فوركين"}</strong><p style={{ margin: "5px 0", whiteSpace: "pre-wrap" }}>{c.body}</p><span className="muted">{new Date(c.created_at).toLocaleString("ar-EG")}</span></div>)}
              {!comments[p.id]?.length && <p className="muted">لا توجد تعليقات حتى الآن.</p>}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <input className="field" style={{ margin: 0, flex: 1 }} placeholder="اكتب تعليقًا..." value={commentDraft[p.id] || ""}
                  onChange={(e) => setCommentDraft((old) => ({ ...old, [p.id]: e.target.value }))} />
                <button className="btn" disabled={busy === p.id || !(commentDraft[p.id] || "").trim()} onClick={() => void addComment(p)}><Send size={16} /></button>
              </div>
            </section>}
          </article>
        )) : <div className="card" style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 35, marginBottom: 10 }}>✦</div><h3>{search ? "لا توجد نتائج" : "أهلاً بك في VORQEN"}</h3>
          <p className="muted">{search ? "جرّب كلمة بحث أخرى." : "ابدأ أول منشور، وافتح باب المستقبل."}</p>
        </div>}
        <button className="btn secondary" onClick={() => void load()} style={{ alignSelf: "center" }}><RefreshCw size={15} style={{ verticalAlign: "middle" }} /> تحديث المنشورات</button>
      </main>

      <aside className="rightcol">
        <div className="card"><div className="right-title">اكتشف فوركين</div>
          <Link href="/jobs" className="trend"><strong>فرص جديدة</strong><div className="muted">تابع أحدث الوظائف والتدريبات</div></Link><Link href="/projects" className="trend"><strong>مشاريع واعدة</strong><div className="muted">اعثر على شريك لفكرتك</div></Link><Link href="/services" className="trend"><strong>خدمات المجتمع</strong><div className="muted">اعرض خدمتك أو اطلب ما تحتاجه</div></Link>
        </div>
        <div className="card" style={{ marginTop: 15 }}><div className="right-title">عن VORQEN</div>
          <p className="muted" style={{ lineHeight: 2 }}>مجتمع يجمع الناس والفرص والأفكار والخدمات في مكان واحد.</p><div className="muted">© 2026 VORQEN</div>
        </div>
      </aside>
    </div></div>
    <nav className="mobile-menu">{[Home, Compass, Plus, MessageCircle, Users].map((Icon, i) => <Link href={i === 0 ? "/" : i === 2 ? "/create" : "#"} key={i}><Icon /></Link>)}</nav>
  </>;
}
