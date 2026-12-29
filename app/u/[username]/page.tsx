"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, MapPin, Briefcase, Globe, BadgeCheck, UserPlus, UserCheck, Ban, VolumeX } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username || "").replace(/^@/, "");
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [reposts, setReposts] = useState<any[]>([]);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [requestPending, setRequestPending] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const { data: auth } = await db.auth.getUser();
      setUser(auth.user);
      const { data: p, error: profileError } = await db.from("profiles")
        .select("id,display_name,username,bio,city,field,website,account_type,is_verified,created_at,avatar_url,cover_url,is_private,pronouns,category,contact_email,contact_phone,social_links,pinned_post_id")
        .eq("username", username).maybeSingle();
      if (profileError || !p) {
        setError(profileError?.message || "هذا الملف الشخصي غير موجود.");
        setLoading(false); return;
      }
      setProfile(p);
      const [postRows, followerRows, followingRows, followRow, requestRow, blockRow, muteRow] = await Promise.all([
        db.from("posts").select("id,body,created_at").eq("author_id", p.id).order("created_at", { ascending: false }).limit(50),
        db.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", p.id),
        db.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", p.id),
        auth.user && auth.user.id !== p.id
          ? db.from("follows").select("follower_id").eq("follower_id", auth.user.id).eq("following_id", p.id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        auth.user && auth.user.id !== p.id
          ? db.from("follow_requests").select("status").eq("requester_id", auth.user.id).eq("target_id", p.id).eq("status","pending").maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        auth.user && auth.user.id !== p.id
          ? db.from("user_blocks").select("blocked_id").eq("blocker_id", auth.user.id).eq("blocked_id", p.id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        auth.user && auth.user.id !== p.id
          ? db.from("user_mutes").select("muted_id").eq("muter_id", auth.user.id).eq("muted_id", p.id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      setPosts(postRows.data || []);
      const { data: repostRows } = await db.from("reposts").select("id,caption,created_at,posts!reposts_post_id_fkey(id,body,created_at,author_id)").eq("user_id",p.id).order("created_at",{ascending:false}).limit(50);
      setReposts(repostRows || []);
      setFollowers(followerRows.count || 0);
      setFollowing(followingRows.count || 0);
      setIsFollowing(!!followRow.data);
      setRequestPending(!!requestRow.data);
      setIsBlocked(!!blockRow.data);
      setIsMuted(!!muteRow.data);
      setLoading(false);
    }
    void load();
  }, [db, username]);

  async function toggleFollow() {
    if (!user) { window.location.href = "/login?next=/u/" + encodeURIComponent(username); return; }
    if (!profile || busy || user.id === profile.id) return;
    setBusy(true); setError("");
    let result: {error:any};
    if (isFollowing) {
      result = await db.from("follows").delete().eq("follower_id", user.id).eq("following_id", profile.id);
      if (!result.error) { setIsFollowing(false); setFollowers(n=>Math.max(0,n-1)); }
    } else if (profile.is_private && !requestPending) {
      result = await db.from("follow_requests").insert({requester_id:user.id,target_id:profile.id,status:"pending"});
      if (!result.error) setRequestPending(true);
    } else if (profile.is_private && requestPending) {
      result = await db.from("follow_requests").delete().eq("requester_id",user.id).eq("target_id",profile.id);
      if (!result.error) setRequestPending(false);
    } else {
      result = await db.from("follows").insert({ follower_id: user.id, following_id: profile.id });
      if (!result.error) { setIsFollowing(true); setFollowers(n=>n+1); }
    }
    if (result.error) setError(result.error.message);
    setBusy(false);
  }

  async function toggleBlock(){
    if(!user||!profile||busy)return;
    setBusy(true);setError("");
    const result=isBlocked
      ? await db.from("user_blocks").delete().eq("blocker_id",user.id).eq("blocked_id",profile.id)
      : await db.from("user_blocks").insert({blocker_id:user.id,blocked_id:profile.id});
    if(result.error)setError(result.error.message);else setIsBlocked(!isBlocked);
    setBusy(false);
  }

  async function toggleMute(){
    if(!user||!profile||busy)return;
    setBusy(true);setError("");
    const result=isMuted
      ? await db.from("user_mutes").delete().eq("muter_id",user.id).eq("muted_id",profile.id)
      : await db.from("user_mutes").insert({muter_id:user.id,muted_id:profile.id});
    if(result.error)setError(result.error.message);else setIsMuted(!isMuted);
    setBusy(false);
  }

  if (loading) return <main className="auth-wrap">جارٍ تحميل الملف الشخصي...</main>;
  if (!profile) return <div className="shell"><div className="card" style={{ marginTop: 30 }}>{error || "الملف غير موجود."}<p><Link href="/">العودة للرئيسية</Link></p></div></div>;

  return <div className="shell" style={{ maxWidth: 900, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <section className="card" style={{
      backgroundImage: profile.cover_url ? "linear-gradient(90deg,rgba(8,8,8,.9),rgba(8,8,8,.55)),url(" + profile.cover_url + ")" : undefined,
      backgroundSize: "cover",
      backgroundPosition: "center",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div className="avatar" style={{ width: 76, height: 76, fontSize: 28, overflow: "hidden", border: "2px solid #777" }}>
          {profile.avatar_url ? <img src={profile.avatar_url} alt="الصورة الشخصية" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (profile.display_name?.[0] || "V")}
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{profile.display_name}{profile.is_verified && <BadgeCheck size={18} style={{ marginRight: 6, verticalAlign: "middle" }} />}</h1>
          <div className="muted">@{profile.username} · {profile.account_type}</div>
        </div>
        {user?.id !== profile.id && <button className="btn" disabled={busy} onClick={() => void toggleFollow()}>{isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />} {isFollowing ? "تتابعه" : profile.is_private ? requestPending ? "إلغاء طلب المتابعة" : "طلب متابعة" : "متابعة"}</button>}
      </div>
      {user?.id !== profile.id && <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}><button className="btn secondary" disabled={busy} onClick={()=>void toggleMute()}><VolumeX size={15}/> {isMuted?"إلغاء الكتم":"كتم الحساب"}</button><button className="btn secondary" disabled={busy} onClick={()=>void toggleBlock()}><Ban size={15}/> {isBlocked?"إلغاء الحظر":"حظر الحساب"}</button></div>}
      {profile.bio && <p style={{ lineHeight: 1.9, marginTop: 18 }}>{profile.bio}</p>}
      {profile.pronouns && <p className="muted" style={{margin:"8px 0"}}>{profile.pronouns}</p>}
      {profile.category && <p className="muted" style={{margin:"8px 0"}}>التصنيف: {profile.category}</p>}
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12 }}>
        {profile.city && <span className="muted"><MapPin size={14} style={{ verticalAlign: "middle" }} /> {profile.city}</span>}
        {profile.field && <span className="muted"><Briefcase size={14} style={{ verticalAlign: "middle" }} /> {profile.field}</span>}
        {profile.website && <a className="muted" href={profile.website} target="_blank" rel="noreferrer"><Globe size={14} style={{ verticalAlign: "middle" }} /> الموقع الإلكتروني</a>}
        {profile.contact_email && <a className="muted" href={"mailto:"+profile.contact_email}>البريد للتواصل</a>}
        {profile.contact_phone && <a className="muted" href={"tel:"+profile.contact_phone}>اتصال</a>}
        {Object.entries(profile.social_links || {}).filter(([,v])=>typeof v==="string"&&v.trim()).map(([k,v])=><a className="muted" key={k} href={v as string} target="_blank" rel="noreferrer">{k}</a>)}
      </div>
      <div style={{ display: "flex", gap: 22, borderTop: "1px solid #292929", marginTop: 18, paddingTop: 14 }}>
        <strong>{followers} <span className="muted">متابع</span></strong><strong>{following} <span className="muted">يتابع</span></strong><strong>{posts.length} <span className="muted">منشور</span></strong><strong>{reposts.length} <span className="muted">إعادة نشر</span></strong>
      </div>
    </section>
    {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
    <h2>المنشورات</h2>
    {posts.length ? [...posts].sort((a,b)=>(a.id===profile.pinned_post_id?-1:0)-(b.id===profile.pinned_post_id?-1:0)).map((post) => <article className="card" key={post.id} style={{ marginBottom: 12 }}>
      {post.id===profile.pinned_post_id && <div className="muted" style={{marginBottom:8}}>📌 منشور مثبّت</div>}
      <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{post.body || "منشور وسائط"}</p>
      <span className="muted">{new Date(post.created_at).toLocaleString("ar-EG")}</span>
    </article>) : <div className="card">لا توجد منشورات عامة حتى الآن.</div>}
    <h2>إعادات النشر</h2>
    {reposts.length ? reposts.map((item:any)=><article className="card" key={item.id} style={{marginBottom:12}}>
      <div className="muted" style={{marginBottom:8}}>أعاد نشر هذا المحتوى · {new Date(item.created_at).toLocaleString("ar-EG")}</div>
      {item.caption && <p>{item.caption}</p>}
      <p style={{whiteSpace:"pre-wrap",lineHeight:1.9}}>{item.posts?.body || "محتوى وسائط"}</p>
    </article>) : <div className="card">لم يُعد نشر أي محتوى بعد.</div>}
  </div>;
}
