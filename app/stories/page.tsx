"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Trash2, Eye, ChevronLeft, ChevronRight, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Story = {
  id: string; user_id: string; media_url: string; media_path: string;
  media_type: "image" | "video"; caption: string | null; created_at: string; expires_at: string;
  profiles?: { display_name?: string; username?: string | null; avatar_url?: string | null } | null;
  story_views?: { count: number }[];
};

export default function StoriesPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showViews, setShowViews] = useState(false);
  const [reactionCount,setReactionCount]=useState(0);
  const [reacted,setReacted]=useState(false);
  const [replyDraft,setReplyDraft]=useState("");
  const [replySending,setReplySending]=useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data: auth } = await db.auth.getUser();
    setUser(auth.user);
    const { data, error: queryError } = await db.from("stories")
      .select("id,user_id,media_url,media_path,media_type,caption,created_at,expires_at,profiles!stories_user_id_fkey(display_name,username,avatar_url),story_views(count)")
      .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(100);
    if (queryError) setError("تعذر تحميل القصص: " + queryError.message);
    setStories((data || []) as Story[]);
    setLoading(false);
  }, [db]);

  useEffect(() => { void load(); }, [load]);

  const current = stories[index];
  const next = useCallback(() => { setIndex(i => Math.min(i + 1, stories.length - 1)); setShowViews(false); }, [stories.length]);
  const previous = useCallback(() => { setIndex(i => Math.max(0, i - 1)); setShowViews(false); }, []);

  useEffect(() => {
    if (!current) return;
    setReplyDraft("");
    void (async()=>{
      const {count}=await db.from("story_reactions").select("id",{count:"exact",head:true}).eq("story_id",current.id);
      setReactionCount(count||0);
      if(user){
        const {data}=await db.from("story_reactions").select("id").eq("story_id",current.id).eq("user_id",user.id).maybeSingle();
        setReacted(!!data);
      }else setReacted(false);
    })();
    if (user && current.user_id !== user.id) {
      void db.from("story_views").upsert({ story_id: current.id, viewer_id: user.id }, { onConflict: "story_id,viewer_id", ignoreDuplicates: true });
    }
    if (current.media_type === "image") {
      const timer = window.setTimeout(() => next(), 5000);
      return () => window.clearTimeout(timer);
    }
  }, [current?.id, current?.media_type, current?.user_id, db, next, user]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") next();
      if (e.key === "ArrowRight") previous();
      if (e.key === "Escape") window.location.href = "/";
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous]);

  async function toggleReaction(){
    if(!user){window.location.href="/login?next=/stories";return;}
    if(!current)return;
    const result=reacted
      ? await db.from("story_reactions").delete().eq("story_id",current.id).eq("user_id",user.id)
      : await db.from("story_reactions").insert({story_id:current.id,user_id:user.id,reaction_type:"like"});
    if(result.error)setError("تعذر تسجيل التفاعل: "+result.error.message);
    else{setReacted(!reacted);setReactionCount(n=>Math.max(0,n+(reacted?-1:1)));}
  }

  async function sendReply(e:React.FormEvent){
    e.preventDefault();
    if(!user){window.location.href="/login?next=/stories";return;}
    if(!current||current.user_id===user.id||!replyDraft.trim()||replySending)return;
    setReplySending(true);setError("");
    const {error:e2}=await db.from("story_replies").insert({story_id:current.id,sender_id:user.id,body:replyDraft.trim()});
    if(e2)setError("تعذر إرسال الرد: "+e2.message);else setReplyDraft("");
    setReplySending(false);
  }

  async function removeStory() {
    if (!current || !user || current.user_id !== user.id) return;
    const { error: deleteError } = await db.from("stories").delete().eq("id", current.id).eq("user_id", user.id);
    if (deleteError) { setError("تعذر حذف القصة: " + deleteError.message); return; }
    await db.storage.from("story-media").remove([current.media_path]);
    const remaining = stories.filter(s => s.id !== current.id);
    setStories(remaining); setIndex(i => Math.max(0, Math.min(i, remaining.length - 1)));
  }

  return <main dir="rtl" style={{ minHeight: "100dvh", background: "#050505", color: "#fff", display: "grid", placeItems: "center", padding: 12 }}>
    <div style={{position:"fixed",zIndex:10,top:18,right:18,left:18,display:"flex",justifyContent:"space-between",alignItems:"center"}}><Link href="/" aria-label="العودة للرئيسية" style={{color:"white"}}><ArrowRight/></Link><Link href="/stories/replies" style={{color:"white",textDecoration:"none",background:"#171717",border:"1px solid #444",borderRadius:20,padding:"7px 12px",fontSize:13}}>ردود القصص</Link></div>
    {loading ? <p style={{ color: "#aaa" }}>جارٍ تحميل القصص...</p> : !current ? <div style={{ textAlign: "center", padding: 24 }}>
      <div style={{ fontSize: 42 }}>◉</div><h2>لا توجد قصص نشطة</h2><p style={{ color: "#999" }}>شارك لحظتك الأولى مع مجتمع VORQEN.</p><Link href="/create/story" style={{ display: "inline-flex", gap: 8, alignItems: "center", background: "#eee", color: "#111", padding: "12px 16px", borderRadius: 12, textDecoration: "none" }}><Plus size={17}/> إنشاء قصة</Link>
    </div> : <section style={{ position: "relative", width: "min(100%, 440px)", height: "min(92dvh, 820px)", background: "#111", borderRadius: 22, overflow: "hidden", boxShadow: "0 20px 70px #000" }}>
      <div style={{ position: "absolute", zIndex: 5, top: 12, right: 12, left: 12, display: "flex", gap: 4 }}>
        {stories.map((s, i) => <div key={s.id} style={{ height: 3, flex: 1, borderRadius: 4, background: i <= index ? "#fff" : "#ffffff55", overflow: "hidden" }}>
          {i === index && <div key={s.id + "-" + index} style={{ height: "100%", background: "#fff", animation: s.media_type === "image" ? "storyProgress 5s linear forwards" : "none" }}/>}
        </div>)}
      </div>
      {current.media_type === "video" ? <video key={current.id} src={current.media_url} autoPlay playsInline onEnded={next} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}/> : <img src={current.media_url} alt={current.caption || "قصة"} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}/>}
      <div style={{ position: "absolute", inset: "0 0 auto", padding: "28px 14px 55px", background: "linear-gradient(#0009,transparent)", display: "flex", alignItems: "center", gap: 9 }}>
        <div style={{ width: 38, height: 38, borderRadius: "50%", overflow: "hidden", background: "#333", display: "grid", placeItems: "center" }}>{current.profiles?.avatar_url ? <img src={current.profiles.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }}/> : (current.profiles?.display_name?.[0] || "V")}</div>
        <div style={{ flex: 1 }}><strong>{current.profiles?.display_name || "عضو VORQEN"}</strong><div style={{ fontSize: 11, color: "#ddd" }}>{new Date(current.created_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</div></div>
        {user?.id === current.user_id && <button onClick={() => setShowViews(v => !v)} aria-label="المشاهدات" style={iconButton}><Eye size={18}/></button>}
        {user?.id === current.user_id && <button onClick={() => void removeStory()} aria-label="حذف القصة" style={iconButton}><Trash2 size={18}/></button>}
        <Link href="/create/story" aria-label="إضافة قصة" style={{ color: "white" }}><Plus/></Link>
      </div>
      <div style={{ position: "absolute", inset: "0 0 0", display: "flex" }}>
        <button onClick={previous} aria-label="القصة السابقة" style={{ flex: 1, background: "transparent", border: 0 }}/>
        <button onClick={next} aria-label="القصة التالية" style={{ flex: 1, background: "transparent", border: 0 }}/>
      </div>
      {current.caption && <div style={{ position: "absolute", zIndex: 4, bottom: 26, right: 18, left: 18, textAlign: "center", textShadow: "0 1px 8px #000", pointerEvents: "none", lineHeight: 1.7 }}>{current.caption}</div>}
      <div style={{position:"absolute",zIndex:9,bottom:10,right:12,left:12,display:"flex",alignItems:"center",gap:8,pointerEvents:"auto"}}>
        <button onClick={()=>void toggleReaction()} aria-label="تفاعل مع القصة" style={{...iconButton,width:44,height:44,flexShrink:0,background:reacted?"#f2f2f2":"#0009",color:reacted?"#111":"#fff"}}>♥ {reactionCount}</button>
        {user?.id!==current.user_id&&<form onSubmit={sendReply} style={{display:"flex",gap:6,flex:1,minWidth:0}}>
          <input value={replyDraft} onChange={e=>setReplyDraft(e.target.value)} maxLength={1000} placeholder="رد على القصة..." style={{flex:1,minWidth:0,border:"1px solid #ffffff55",background:"#0009",color:"#fff",borderRadius:24,padding:"10px 13px",outline:"none"}}/>
          <button disabled={!replyDraft.trim()||replySending} style={{...iconButton,width:44,height:44,background:"#f2f2f2",color:"#111",opacity:replySending ? .5 : 1}}>➤</button>
        </form>}
      </div>
      {showViews && <div style={{ position: "absolute", zIndex: 8, bottom: 0, right: 0, left: 0, padding: 18, background: "#111f", borderTop: "1px solid #444" }}>المشاهدات: {current.story_views?.[0]?.count ?? 0}</div>}
      <button onClick={() => window.location.href="/"} aria-label="إغلاق القصص" style={{ position: "absolute", zIndex: 7, bottom: 12, left: 12, ...iconButton }}><X size={18}/></button>
      <button onClick={previous} disabled={index===0} aria-label="السابق" style={{ position: "absolute", zIndex: 7, top: "50%", right: 8, ...iconButton, opacity: index === 0 ? 0.35 : 1 }}><ChevronRight/></button>
      <button onClick={next} disabled={index===stories.length-1} aria-label="التالي" style={{ position: "absolute", zIndex: 7, top: "50%", left: 8, ...iconButton, opacity: index === stories.length - 1 ? 0.35 : 1 }}><ChevronLeft/></button>
    </section>}
    {error && <p role="alert" style={{ position: "fixed", bottom: 10, color: "#ffaaaa" }}>{error}</p>}
    <style jsx>{`@keyframes storyProgress { from { width: 0 } to { width: 100% } }`}</style>
  </main>;
}

const iconButton: React.CSSProperties = { border: "1px solid #ffffff44", background: "#0007", color: "white", borderRadius: 99, width: 34, height: 34, display: "grid", placeItems: "center", cursor: "pointer" };
