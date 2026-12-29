"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Shield, LogOut, KeyRound, Mail, UserRound, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SettingsPage() {
  const db=useMemo(()=>createClient(),[]);
  const router=useRouter();
  const [user,setUser]=useState<any>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [isPrivate,setIsPrivate]=useState(false);
  const [blocks,setBlocks]=useState<any[]>([]);
  const [mutes,setMutes]=useState<any[]>([]);
  const [requests,setRequests]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  useEffect(()=>{void (async()=>{
    const {data}=await db.auth.getUser();
    if(!data.user){window.location.href="/login?next=/settings";return;}
    setUser(data.user);setEmail(data.user.email||"");
    const [profile,blocked,muted,incoming]=await Promise.all([
      db.from("profiles").select("is_private").eq("id",data.user.id).maybeSingle(),
      db.from("user_blocks").select("blocked_id,created_at").eq("blocker_id",data.user.id).order("created_at",{ascending:false}),
      db.from("user_mutes").select("muted_id,created_at").eq("muter_id",data.user.id).order("created_at",{ascending:false}),
      db.from("follow_requests").select("requester_id,created_at,status").eq("target_id",data.user.id).eq("status","pending").order("created_at",{ascending:false})
    ]);
    setIsPrivate(!!profile.data?.is_private);setBlocks(blocked.data||[]);setMutes(muted.data||[]);setRequests(incoming.data||[]);
    setLoading(false);
  })();},[db]);

  async function updateEmail(e:React.FormEvent){
    e.preventDefault();if(!user||busy||!email.trim()||email.trim()===user.email)return;
    setBusy(true);setError("");setMessage("");
    const {error:e2}=await db.auth.updateUser({email:email.trim()});
    if(e2)setError(e2.message);else setMessage("تم طلب تغيير البريد. راجع بريدك الحالي والجديد إذا طلب Supabase التأكيد.");
    setBusy(false);
  }
  async function updatePassword(e:React.FormEvent){
    e.preventDefault();if(!user||busy)return;
    if(password.length<8){setError("كلمة المرور يجب ألا تقل عن 8 أحرف.");return;}
    if(password!==confirm){setError("تأكيد كلمة المرور غير مطابق.");return;}
    setBusy(true);setError("");setMessage("");
    const {error:e2}=await db.auth.updateUser({password});
    if(e2)setError(e2.message);else{setMessage("تم تحديث كلمة المرور.");setPassword("");setConfirm("");}
    setBusy(false);
  }
  async function togglePrivacy(next:boolean){
    if(!user||busy)return;setBusy(true);setError("");setMessage("");
    const {error:e2}=await db.from("profiles").update({is_private:next}).eq("id",user.id);
    if(e2)setError(e2.message);else{setIsPrivate(next);setMessage(next?"تم تحويل الحساب إلى خاص.":"تم جعل الحساب عامًا.");}
    setBusy(false);
  }
  async function removeBlock(id:string){
    const {error:e2}=await db.from("user_blocks").delete().eq("blocker_id",user.id).eq("blocked_id",id);
    if(e2)setError(e2.message);else setBlocks(old=>old.filter(x=>x.blocked_id!==id));
  }
  async function removeMute(id:string){
    const {error:e2}=await db.from("user_mutes").delete().eq("muter_id",user.id).eq("muted_id",id);
    if(e2)setError(e2.message);else setMutes(old=>old.filter(x=>x.muted_id!==id));
  }
  async function decideRequest(id:string,accept:boolean){
    if(!user||busy)return;setBusy(true);setError("");
    let actionError:any=null;
    if(accept){
      const {error:followError}=await db.from("follows").upsert({follower_id:id,following_id:user.id},{onConflict:"follower_id,following_id",ignoreDuplicates:true});
      actionError=followError;
    }
    if(!actionError){
      const {error:requestError}=await db.from("follow_requests").update({status:accept?"accepted":"rejected",updated_at:new Date().toISOString()}).eq("requester_id",id).eq("target_id",user.id);
      actionError=requestError;
    }
    if(actionError)setError(actionError.message);
    else setRequests(old=>old.filter(x=>x.requester_id!==id));
    setBusy(false);
  }

  async function signOut(){
    setBusy(true);const {error:e2}=await db.auth.signOut();
    if(e2){setError(e2.message);setBusy(false);return;}
    router.replace("/login");router.refresh();
  }

  if(loading)return <main className="auth-wrap">جارٍ تحميل الإعدادات...</main>;
  return <main className="shell" style={{maxWidth:850,paddingBottom:70}} dir="rtl">
    <header className="topbar" style={{margin:"0 -22px 22px"}}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17}/> الرئيسية</Link></header>
    <section className="card"><h1 style={{marginTop:0}}>إعدادات الحساب</h1><p className="muted">إدارة بيانات الدخول وأمان حسابك.</p><div style={{display:"flex",alignItems:"center",gap:12}}><span className="avatar"><UserRound/></span><div><strong>{user?.user_metadata?.display_name||"عضو VORQEN"}</strong><div className="muted">{user?.email}</div></div></div></section>
    {message&&<div className="card" style={{marginTop:14,color:"#ddd"}} role="status">{message}</div>}
    {error&&<div className="card" style={{marginTop:14,color:"#ffb5b5"}} role="alert">{error}</div>}
    <form className="card" onSubmit={updateEmail} style={{marginTop:14}}>
      <h2 style={{fontSize:18}}><Mail size={18} style={{verticalAlign:"middle"}}/> تغيير البريد الإلكتروني</h2>
      <input className="field" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
      <button className="btn" disabled={busy||email.trim()===user?.email}>حفظ البريد الإلكتروني</button>
    </form>
    <form className="card" onSubmit={updatePassword} style={{marginTop:14}}>
      <h2 style={{fontSize:18}}><KeyRound size={18} style={{verticalAlign:"middle"}}/> تغيير كلمة المرور</h2>
      <label>كلمة المرور الجديدة</label><input className="field" type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/>
      <label>تأكيد كلمة المرور</label><input className="field" type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/>
      <button className="btn" disabled={busy}>تحديث كلمة المرور</button>
    </form>
    <section className="card" style={{marginTop:14}}>
      <h2 style={{fontSize:18}}><Shield size={18} style={{verticalAlign:"middle"}}/> الخصوصية والأمان</h2>
      <p className="muted">راجع بيانات ملفك الشخصي وإدارة ظهور معلوماتك.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link className="btn secondary" href="/profile">تعديل الملف الشخصي</Link><Link className="btn secondary" href="/search"><ExternalLink size={15}/> البحث عن الحسابات</Link></div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginTop:14,paddingTop:14,borderTop:"1px solid #292929"}}>
        <div><strong>حساب خاص</strong><p className="muted">عند التفعيل، لا يرى منشوراتك إلا المتابعون المقبولون.</p></div>
        <button className={"btn "+(isPrivate?"":"secondary")} disabled={busy} onClick={()=>void togglePrivacy(!isPrivate)}>{isPrivate?"الحساب خاص — إيقاف":"الحساب عام — تفعيل الخاص"}</button>
      </div>
    </section>
    <section className="card" style={{marginTop:14}}>
      <h2 style={{fontSize:18}}>طلبات المتابعة ({requests.length})</h2>
      {requests.map(x=><div className="trend" key={x.requester_id} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"center"}}>
        <span><strong>طلب متابعة جديد</strong><span className="muted" style={{display:"block"}}>{x.requester_id}</span></span>
        <span style={{display:"flex",gap:8}}><button className="btn" disabled={busy} onClick={()=>void decideRequest(x.requester_id,true)}>قبول</button><button className="btn secondary" disabled={busy} onClick={()=>void decideRequest(x.requester_id,false)}>رفض</button></span>
      </div>)}
      {!requests.length&&<p className="muted">لا توجد طلبات متابعة معلقة.</p>}
    </section>
    <section className="card" style={{marginTop:14}}>
      <h2 style={{fontSize:18}}>الحسابات المحظورة ({blocks.length})</h2>
      {blocks.map(x=><div className="trend" key={x.blocked_id} style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center"}}><span className="muted">{x.blocked_id}</span><button className="btn secondary" onClick={()=>void removeBlock(x.blocked_id)}>إلغاء الحظر</button></div>)}
      {!blocks.length&&<p className="muted">لا توجد حسابات محظورة.</p>}
    </section>
    <section className="card" style={{marginTop:14}}>
      <h2 style={{fontSize:18}}>الحسابات المكتومة ({mutes.length})</h2>
      {mutes.map(x=><div className="trend" key={x.muted_id} style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center"}}><span className="muted">{x.muted_id}</span><button className="btn secondary" onClick={()=>void removeMute(x.muted_id)}>إلغاء الكتم</button></div>)}
      {!mutes.length&&<p className="muted">لا توجد حسابات مكتومة.</p>}
    </section>
    <button className="btn secondary" style={{marginTop:14,width:"100%"}} disabled={busy} onClick={()=>void signOut()}><LogOut size={17} style={{verticalAlign:"middle"}}/> تسجيل الخروج من الحساب</button>
  </main>;
}
