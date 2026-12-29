"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Users, FileText, Hash, BadgeCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Person = { id:string; display_name:string; username:string|null; avatar_url:string|null; bio:string|null; is_verified:boolean };
type Post = { id:string; body:string|null; created_at:string; author_id:string; post_type:string; media:any; profiles?:{display_name:string;username:string|null;avatar_url:string|null}|{display_name:string;username:string|null;avatar_url:string|null}[]|null };

export default function SearchPage() {
  const db = useMemo(() => createClient(), []);
  const [term,setTerm] = useState("");
  const [people,setPeople] = useState<Person[]>([]);
  const [posts,setPosts] = useState<Post[]>([]);
  const [tab,setTab] = useState<"all"|"people"|"posts"|"tags">("all");
  const [loading,setLoading] = useState(false);
  const [searched,setSearched] = useState(false);
  const [error,setError] = useState("");
  const [tags,setTags] = useState<string[]>([]);

  async function runSearch(e?:FormEvent, override?:string) {
    e?.preventDefault();
    const q=(override ?? term).trim().replace(/^[@#]/,"");
    if(!q || loading) return;
    setLoading(true); setError(""); setSearched(true);
    const [p, byName, byUsername] = await Promise.all([
      db.from("posts").select("id,body,created_at,author_id,post_type,media,profiles!posts_author_id_fkey(display_name,username,avatar_url)")
        .eq("visibility","public").ilike("body","%"+q+"%").order("created_at",{ascending:false}).limit(40),
      db.from("profiles").select("id,display_name,username,avatar_url,bio,is_verified").ilike("display_name","%"+q+"%").order("created_at",{ascending:false}).limit(30),
      db.from("profiles").select("id,display_name,username,avatar_url,bio,is_verified").ilike("username","%"+q+"%").order("created_at",{ascending:false}).limit(30)
    ]);
    if(p.error || byName.error || byUsername.error) setError((p.error || byName.error || byUsername.error)?.message || "تعذر تنفيذ البحث.");
    setPosts((p.data || []) as Post[]);
    const uniquePeople = new Map<string, Person>();
    for (const person of [...(byName.data || []), ...(byUsername.data || [])] as Person[]) uniquePeople.set(person.id, person);
    setPeople([...uniquePeople.values()].slice(0,30));
    const found = new Set<string>();
    for(const row of (p.data || []) as Post[]) for(const match of (row.body || "").matchAll(/#[\p{L}\p{N}_]+/gu)) found.add(match[0]);
    setTags([...found].filter(x=>x.toLowerCase().includes("#"+q.toLowerCase()) || x.toLowerCase().includes(q.toLowerCase())).slice(0,20));
    setLoading(false);
  }

  const showPeople=tab==="all"||tab==="people";
  const showPosts=tab==="all"||tab==="posts";
  const showTags=tab==="all"||tab==="tags";
  return <main className="shell" style={{maxWidth:920,paddingBottom:70}} dir="rtl">
    <header className="topbar" style={{margin:"0 -22px 22px"}}>
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <Link href="/" className="navitem"><ArrowRight size={17}/> الرئيسية</Link>
    </header>
    <section className="card">
      <h1 style={{marginTop:0}}>استكشف VORQEN</h1>
      <p className="muted">ابحث عن الأشخاص والمنشورات والهاشتاجات.</p>
      <form onSubmit={runSearch} style={{display:"flex",gap:9}}>
        <input className="field" style={{margin:0,flex:1}} value={term} onChange={e=>setTerm(e.target.value)} placeholder="ابحث باسم شخص أو كلمة أو هاشتاج..." maxLength={100}/>
        <button className="btn" disabled={!term.trim()||loading}><Search size={17}/> بحث</button>
      </form>
    </section>
    {searched && <div className="card" style={{marginTop:14}}>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {([["all","الكل"],["people","الأشخاص"],["posts","المنشورات"],["tags","الهاشتاجات"]] as const).map(([id,label])=><button key={id} className={"btn "+(tab===id?"":"secondary")} onClick={()=>setTab(id)}>{label}</button>)}
      </div>
      {error && <p role="alert" style={{color:"#ffb5b5"}}>{error}</p>}
      {loading ? <p className="muted">جارٍ البحث...</p> : <>
        {showPeople && <section style={{marginTop:20}}>
          <h2 style={{fontSize:18}}><Users size={18} style={{verticalAlign:"middle"}}/> الأشخاص ({people.length})</h2>
          {people.map(person=><Link key={person.id} href={person.username?"/u/"+encodeURIComponent(person.username):"/profile"} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 4px",borderBottom:"1px solid #292929"}}>
            <span className="avatar" style={{overflow:"hidden"}}>{person.avatar_url?<img src={person.avatar_url} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:person.display_name?.[0]||"V"}</span>
            <span style={{flex:1}}><strong>{person.display_name}{person.is_verified&&<BadgeCheck size={15} style={{verticalAlign:"middle",marginRight:5}}/>}</strong><span className="muted" style={{display:"block"}}>{person.username?"@"+person.username:"عضو VORQEN"}</span></span>
          </Link>)}
          {!people.length&&<p className="muted">لا توجد حسابات مطابقة.</p>}
        </section>}
        {showPosts && <section style={{marginTop:20}}>
          <h2 style={{fontSize:18}}><FileText size={18} style={{verticalAlign:"middle"}}/> المنشورات ({posts.length})</h2>
          {posts.map(post=>{ const author=Array.isArray(post.profiles)?post.profiles[0]:post.profiles; return <article key={post.id} className="card" style={{marginTop:10,background:"#0b0b0b"}}>
            <Link href={author?.username?"/u/"+encodeURIComponent(post.profiles.username):"/"}><strong>{author?.display_name||"عضو VORQEN"}</strong><span className="muted" style={{marginRight:8}}>{post.profiles?.username?"@"+post.profiles.username:""}</span></Link>
            <p style={{whiteSpace:"pre-wrap",lineHeight:1.9}}>{post.body||"منشور وسائط"}</p>
            {Array.isArray(post.media)&&post.media.some((m:any)=>m.url)&&<Link className="muted" href="/videos">عرض الوسائط في الفيديوهات</Link>}
            <span className="muted" style={{display:"block"}}>{new Date(post.created_at).toLocaleString("ar-EG")}</span>
          </article>;})}
          {!posts.length&&<p className="muted">لا توجد منشورات مطابقة.</p>}
        </section>}
        {showTags && <section style={{marginTop:20}}>
          <h2 style={{fontSize:18}}><Hash size={18} style={{verticalAlign:"middle"}}/> هاشتاجات ({tags.length})</h2>
          {tags.map(tag=><button key={tag} className="btn secondary" style={{margin:"4px"}} onClick={()=>{setTerm(tag);setTab("all");void runSearch(undefined,tag)}}>{tag}</button>)}
          {!tags.length&&<p className="muted">لم نعثر على هاشتاج مطابق داخل المنشورات الحالية.</p>}
        </section>}
      </>}
    </div>}
  </main>;
}
