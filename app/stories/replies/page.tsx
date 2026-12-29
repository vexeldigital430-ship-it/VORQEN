"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function StoryRepliesPage(){
  const db=useMemo(()=>createClient(),[]);
  const [rows,setRows]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  useEffect(()=>{void(async()=>{
    const {data:auth}=await db.auth.getUser();
    if(!auth.user){window.location.href="/login?next=/stories/replies";return;}
    const {data:stories,error:storyError}=await db.from("stories").select("id").eq("user_id",auth.user.id);
    if(storyError){setError(storyError.message);setLoading(false);return;}
    const ids=(stories||[]).map(x=>x.id);
    if(!ids.length){setRows([]);setLoading(false);return;}
    const {data,error:e}=await db.from("story_replies")
      .select("id,story_id,sender_id,body,created_at,profiles!story_replies_sender_id_fkey(display_name,username,avatar_url),stories!story_replies_story_id_fkey(caption)")
      .in("story_id",ids).order("created_at",{ascending:false}).limit(200);
    if(e)setError(e.message);
    setRows(data||[]);setLoading(false);
  })();},[db]);

  return <main className="shell" style={{maxWidth:850,paddingBottom:70}} dir="rtl">
    <header className="topbar" style={{margin:"0 -22px 22px"}}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/stories" className="navitem"><ArrowRight size={17}/> القصص</Link></header>
    <section className="card"><h1 style={{marginTop:0}}><MessageCircle size={22} style={{verticalAlign:"middle"}}/> ردود القصص</h1><p className="muted">الردود التي أرسلها الأعضاء على قصصك.</p></section>
    {error&&<div className="card" role="alert" style={{marginTop:14,color:"#ffb5b5"}}>{error}</div>}
    {loading?<div className="card" style={{marginTop:14}}>جارٍ تحميل الردود...</div>:rows.length?rows.map(row=><article className="card" key={row.id} style={{marginTop:12}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <span className="avatar" style={{overflow:"hidden"}}>{row.profiles?.avatar_url?<img src={row.profiles.avatar_url} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:row.profiles?.display_name?.[0]||"V"}</span>
        <div><strong>{row.profiles?.display_name||"عضو VORQEN"}</strong><div className="muted">{row.profiles?.username?"@"+row.profiles.username+" · ":""}{new Date(row.created_at).toLocaleString("ar-EG")}</div></div>
      </div>
      <p style={{lineHeight:1.9,whiteSpace:"pre-wrap"}}>{row.body}</p>
      {row.stories?.caption&&<p className="muted">رد على قصتك: {row.stories.caption}</p>}
    </article>):<div className="card" style={{marginTop:14,textAlign:"center",padding:35}}>لا توجد ردود على قصصك حتى الآن.</div>}
  </main>;
}
