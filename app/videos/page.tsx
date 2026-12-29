"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Bookmark, Share2, Plus, Volume2, VolumeX, Repeat2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Media = { url?: string; path?: string; mimeType?: string; name?: string };
type VideoPost = {
  id: string; author_id: string; body: string | null; created_at: string;
  media: Media[] | null;
  profiles?: { display_name?: string; username?: string | null; avatar_url?: string | null; is_verified?: boolean } | null;
  reactions?: { count: number }[]; comments?: { count: number }[];
};
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles?: { display_name?: string } | null };

export default function VideosPage() {
  const db = useMemo(() => createClient(), []);
  const [posts, setPosts] = useState<VideoPost[]>([]);
  const [user, setUser] = useState<any>(null);
  const [liked, setLiked] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [reposted, setReposted] = useState<string[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [muted, setMuted] = useState(true);
  const [active, setActive] = useState(0);
  const [commentPost, setCommentPost] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const load = useCallback(async () => {
    setError("");
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    const { data, error: queryError } = await db.from("posts")
      .select("id,author_id,body,media,created_at,profiles!posts_author_id_fkey(display_name,username,avatar_url,is_verified),reactions(count),comments(count)")
      .eq("post_type", "video").eq("visibility", "public")
      .order("created_at", { ascending: false }).limit(60);
    if (queryError) setError("تعذر تحميل الفيديوهات: " + queryError.message);
    setPosts((data || []) as VideoPost[]);
    if (auth.user) {
      const [r, s, f] = await Promise.all([
        db.from("reactions").select("post_id").eq("user_id", auth.user.id),
        db.from("saved_posts").select("post_id").eq("user_id", auth.user.id),
        db.from("follows").select("following_id").eq("follower_id", auth.user.id),
      ]);
      setLiked((r.data || []).map(x => x.post_id));
      setSaved((s.data || []).map(x => x.post_id));
      const { data: repostRows } = await db.from("reposts").select("post_id").eq("user_id",auth.user.id);
      setReposted((repostRows || []).map(x => x.post_id));
      setFollowing((f.data || []).map(x => x.following_id));
    }
  }, [db]);

  useEffect(() => { void load(); }, [load]);

  async function toggleLike(post: VideoPost) {
    if (!user) { window.location.href = "/login?next=/videos"; return; }
    if (busy) return;
    setBusy(post.id);
    const exists = liked.includes(post.id);
    const result = exists
      ? await db.from("reactions").delete().eq("post_id", post.id).eq("user_id", user.id)
      : await db.from("reactions").insert({ post_id: post.id, user_id: user.id, reaction_type: "like" });
    if (result.error) setError(result.error.message);
    else {
      setLiked(old => exists ? old.filter(id => id !== post.id) : [...old, post.id]);
      setPosts(old => old.map(p => p.id === post.id ? { ...p, reactions: [{ count: Math.max(0, (p.reactions?.[0]?.count || 0) + (exists ? -1 : 1)) }] } : p));
    }
    setBusy("");
  }

  async function toggleSave(post: VideoPost) {
    if (!user) { window.location.href = "/login?next=/videos"; return; }
    if (busy) return;
    setBusy(post.id);
    const exists = saved.includes(post.id);
    const result = exists
      ? await db.from("saved_posts").delete().eq("post_id", post.id).eq("user_id", user.id)
      : await db.from("saved_posts").insert({ post_id: post.id, user_id: user.id });
    if (result.error) setError(result.error.message);
    else setSaved(old => exists ? old.filter(id => id !== post.id) : [...old, post.id]);
    setBusy("");
  }

  async function toggleRepost(post: VideoPost) {
    if (!user) { window.location.href = "/login?next=/videos"; return; }
    if (user.id === post.author_id || busy) return;
    setBusy(post.id);
    const exists = reposted.includes(post.id);
    const result = exists
      ? await db.from("reposts").delete().eq("post_id",post.id).eq("user_id",user.id)
      : await db.from("reposts").insert({post_id:post.id,user_id:user.id});
    if (result.error) setError("تعذر تحديث إعادة النشر: "+result.error.message);
    else setReposted(old=>exists?old.filter(id=>id!==post.id):[...old,post.id]);
    setBusy("");
  }

  async function toggleFollow(post: VideoPost) {
    if (!user) { window.location.href = "/login?next=/videos"; return; }
    if (user.id === post.author_id || busy) return;
    setBusy(post.author_id);
    const exists = following.includes(post.author_id);
    const result = exists
      ? await db.from("follows").delete().eq("follower_id", user.id).eq("following_id", post.author_id)
      : await db.from("follows").insert({ follower_id: user.id, following_id: post.author_id });
    if (result.error) setError(result.error.message);
    else setFollowing(old => exists ? old.filter(id => id !== post.author_id) : [...old, post.author_id]);
    setBusy("");
  }

  async function openComments(post: VideoPost) {
    if (commentPost === post.id) { setCommentPost(null); return; }
    setCommentPost(post.id); setComments([]);
    const { data, error: e } = await db.from("comments")
      .select("id,body,created_at,author_id,profiles!comments_author_id_fkey(display_name)")
      .eq("post_id", post.id).order("created_at", { ascending: true }).limit(80);
    if (e) setError(e.message);
    setComments((data || []) as Comment[]);
  }

  async function addComment(post: VideoPost) {
    if (!user) { window.location.href = "/login?next=/videos"; return; }
    if (!draft.trim() || busy) return;
    setBusy(post.id);
    const { data, error: e } = await db.from("comments")
      .insert({ post_id: post.id, author_id: user.id, body: draft.trim() })
      .select("id,body,created_at,author_id,profiles!comments_author_id_fkey(display_name)").single();
    if (e) setError(e.message);
    else {
      setComments(old => [...old, data as Comment]); setDraft("");
      setPosts(old => old.map(p => p.id === post.id ? { ...p, comments: [{ count: (p.comments?.[0]?.count || 0) + 1 }] } : p));
    }
    setBusy("");
  }

  const visible = useMemo(() => posts.filter(p => p.media?.some(m => m.mimeType?.startsWith("video/") && m.url)), [posts]);

  useEffect(() => {
    visible.forEach((post,index)=>{
      const element=videoRefs.current[post.id];
      if(!element)return;
      if(index===active){void element.play().catch(()=>undefined);}
      else element.pause();
    });
  },[active,visible]);

  useEffect(() => {
    const post=visible[active];
    if(!post||!user||post.author_id===user.id)return;
    let watched=0;
    let secondsSinceSave=0;
    let disposed=false;
    const persist=async()=>{
      if(disposed)return;
      const {error:insertError}=await db.from("post_views").insert({post_id:post.id,viewer_id:user.id});
      if(insertError && insertError.code!=="23505")setError("تعذر تسجيل المشاهدة: "+insertError.message);
      const {error:updateError}=await db.from("post_views").update({watched_seconds:watched}).eq("post_id",post.id).eq("viewer_id",user.id);
      if(updateError)setError("تعذر تحديث مدة المشاهدة: "+updateError.message);
    };
    void persist();
    const timer=window.setInterval(()=>{
      if(videoRefs.current[post.id]?.paused)return;
      watched+=1;secondsSinceSave+=1;
      if(secondsSinceSave>=5){secondsSinceSave=0;void persist();}
    },1000);
    return ()=>{
      window.clearInterval(timer);
      disposed=true;
      void db.from("post_views").insert({post_id:post.id,viewer_id:user.id}).then(async({error:insertError})=>{
        if(insertError && insertError.code!=="23505")return;
        await db.from("post_views").update({watched_seconds:watched}).eq("post_id",post.id).eq("viewer_id",user.id);
      });
    };
  },[active,visible,user,db]);

  async function markVideoCompleted(postId:string){
    if(!user)return;
    const {error:e}=await db.from("post_views").update({completed:true}).eq("post_id",postId).eq("viewer_id",user.id);
    if(e)setError("تعذر حفظ إكمال المشاهدة: "+e.message);
  }

  return <main dir="rtl" style={{ height: "100dvh", overflow: "hidden", background: "#000", color: "#fff" }}>
    <header style={{ position: "fixed", zIndex: 20, top: 0, right: 0, left: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "linear-gradient(#0009,transparent)" }}>
      <Link href="/" aria-label="العودة للرئيسية" style={{ color: "white" }}><ArrowRight/></Link>
      <div style={{ display: "flex", gap: 18, fontWeight: 800 }}><span style={{ color: "#fff" }}>لك</span><Link href="/?feed=following" style={{ color: "#aaa", textDecoration: "none" }}>المتابَعون</Link></div>
      <Link href="/create/video" aria-label="إنشاء فيديو" style={{ color: "white" }}><Plus/></Link>
    </header>

    {error && <div role="alert" style={{ position: "fixed", zIndex: 30, top: 60, right: 12, left: 12, padding: 10, background: "#311", borderRadius: 10 }}>{error}</div>}

    {visible.length ? <div onScroll={e => { const el = e.currentTarget; setActive(Math.round(el.scrollTop / el.clientHeight)); }} style={{ height: "100dvh", overflowY: "auto", scrollSnapType: "y mandatory", scrollbarWidth: "none" }}>
      {visible.map((post, index) => {
        const media = post.media?.find(m => m.mimeType?.startsWith("video/") && m.url);
        if (!media?.url) return null;
        const name = post.profiles?.display_name || "عضو VORQEN";
        return <section key={post.id} style={{ height: "100dvh", width: "100%", position: "relative", scrollSnapAlign: "start", background: "#080808", display: "grid", placeItems: "center" }}>
          <video ref={el=>{videoRefs.current[post.id]=el;}} src={media.url} autoPlay={index === active} loop={false} muted={muted} playsInline controls={false} onEnded={e=>{void markVideoCompleted(post.id);e.currentTarget.currentTime=0;void e.currentTarget.play().catch(()=>undefined);}} onClick={e => { const v=e.currentTarget; if(v.paused) void v.play(); else v.pause(); }} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}/>
          <div style={{ position: "absolute", right: 14, bottom: 34, left: 90, textShadow: "0 1px 8px #000", pointerEvents: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10 }}>
              <Link href={post.profiles?.username ? "/u/"+encodeURIComponent(post.profiles.username) : "/profile"} style={{ display: "flex", alignItems: "center", gap: 9, color: "white", textDecoration: "none", pointerEvents: "auto" }}>
                <span style={{ width: 38, height: 38, borderRadius: "50%", overflow: "hidden", background: "#333", display: "grid", placeItems: "center" }}>{post.profiles?.avatar_url ? <img src={post.profiles.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }}/> : name[0]}</span>
                <strong>{name}</strong>{post.profiles?.is_verified && <span>✓</span>}
              </Link>
              {user?.id !== post.author_id && <button onClick={() => void toggleFollow(post)} style={{ pointerEvents: "auto", background: following.includes(post.author_id) ? "#333" : "#f5f5f5", color: following.includes(post.author_id) ? "white" : "#080808", border: "1px solid #777", borderRadius: 8, padding: "6px 10px", fontWeight: 700 }}>{following.includes(post.author_id) ? "متابَع" : "متابعة"}</button>}
            </div>
            {post.body && <p style={{ margin: 0, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{post.body}</p>}
          </div>
          <aside style={{ position: "absolute", left: 14, bottom: 44, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <button aria-label="إعجاب" onClick={() => void toggleLike(post)} style={actionStyle}><Heart fill={liked.includes(post.id) ? "white" : "none"}/><small>{post.reactions?.[0]?.count || 0}</small></button>
            <button aria-label="التعليقات" onClick={() => void openComments(post)} style={actionStyle}><MessageCircle/><small>{post.comments?.[0]?.count || 0}</small></button>
            <button aria-label="حفظ الفيديو" onClick={() => void toggleSave(post)} style={actionStyle}><Bookmark fill={saved.includes(post.id) ? "white" : "none"}/><small>{saved.includes(post.id) ? "محفوظ" : "حفظ"}</small></button>
            <button aria-label="إعادة نشر الفيديو" onClick={() => void toggleRepost(post)} style={actionStyle}><Repeat2/><small>{reposted.includes(post.id) ? "تمت" : "إعادة نشر"}</small></button>
            <button aria-label="مشاركة" onClick={() => void navigator.clipboard?.writeText(window.location.origin + "/videos?video=" + post.id)} style={actionStyle}><Share2/><small>مشاركة</small></button>
            <button aria-label="الصوت" onClick={() => setMuted(v => !v)} style={actionStyle}>{muted ? <VolumeX/> : <Volume2/>}<small>{muted ? "صامت" : "الصوت"}</small></button>
          </aside>
          {commentPost === post.id && <div style={{ position: "absolute", zIndex: 15, bottom: 0, right: 0, left: 0, maxHeight: "62%", overflow: "auto", background: "#111", borderRadius: "18px 18px 0 0", padding: 16, boxShadow: "0 -10px 35px #0009" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><strong>التعليقات</strong><button onClick={() => setCommentPost(null)} style={{ ...actionStyle, width: 34, height: 34 }}>×</button></div>
            {comments.map(c => <div key={c.id} style={{ padding: "10px 0", borderBottom: "1px solid #292929" }}><strong>{c.profiles?.display_name || "عضو"}</strong><p style={{ margin: "4px 0" }}>{c.body}</p></div>)}
            <form onSubmit={e => { e.preventDefault(); void addComment(post); }} style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="اكتب تعليقًا..." style={{ flex: 1, minWidth: 0, background: "#222", color: "white", border: "1px solid #444", borderRadius: 10, padding: 12 }}/>
              <button disabled={!draft.trim() || busy === post.id} style={{ background: "#eee", color: "#111", border: 0, borderRadius: 10, padding: "0 16px" }}>إرسال</button>
            </form>
          </div>}
        </section>;
      })}
    </div> : <div style={{ height: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div><div style={{ fontSize: 42 }}>▶</div><h2>لسه مفيش فيديوهات</h2><p style={{ color: "#aaa" }}>كن أول من يشارك فيديو على VORQEN.</p><Link href="/create/video" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: 12, background: "#eee", color: "#111", borderRadius: 10, textDecoration: "none" }}><Plus size={17}/> إنشاء فيديو</Link></div>
    </div>}
  </main>;
}

const actionStyle: React.CSSProperties = { width: 48, minHeight: 48, border: 0, background: "transparent", color: "white", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer", textShadow: "0 1px 8px #000" };
