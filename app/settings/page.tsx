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
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  useEffect(()=>{void db.auth.getUser().then(({data})=>{if(!data.user){window.location.href="/login?next=/settings";return;}setUser(data.user);setEmail(data.user.email||"");setLoading(false);});},[db]);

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
      <p className="muted" style={{marginTop:14}}>إعدادات الحساب الخاص والحظر وكتم الحسابات ستظهر هنا بعد ربطها بجداول الخصوصية وحفظها في قاعدة البيانات.</p>
    </section>
    <button className="btn secondary" style={{marginTop:14,width:"100%"}} disabled={busy} onClick={()=>void signOut()}><LogOut size={17} style={{verticalAlign:"middle"}}/> تسجيل الخروج من الحساب</button>
  </main>;
}
