"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users, FileText, Flag, Briefcase, ShieldCheck, Settings, Store, Rocket, Video, Camera,
  LayoutDashboard, LogOut, RefreshCw, Trash2, Check, X, BarChart3,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Tab = "overview" | "members" | "posts" | "videos" | "stories" | "analytics" | "reports" | "jobs" | "services" | "projects";
type Row = Record<string, any>;

const tabs: { id: Tab; label: string; icon: any }[] = [
  { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
  { id: "members", label: "الأعضاء", icon: Users },
  { id: "posts", label: "المنشورات", icon: FileText },
  { id: "videos", label: "الفيديوهات", icon: Video },
  { id: "stories", label: "القصص", icon: Camera },
  { id: "analytics", label: "تحليلات المشاهدة", icon: BarChart3 },
  { id: "reports", label: "البلاغات", icon: Flag },
  { id: "jobs", label: "الفرص", icon: Briefcase },
  { id: "services", label: "الخدمات", icon: Store },
  { id: "projects", label: "المشاريع", icon: Rocket },
];

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [allowed, setAllowed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [counts, setCounts] = useState({ users: 0, posts: 0, videos: 0, stories: 0, views: 0, reports: 0, jobs: 0, services: 0, projects: 0 });
  const [members, setMembers] = useState<Row[]>([]);
  const [posts, setPosts] = useState<Row[]>([]);
  const [videos, setVideos] = useState<Row[]>([]);
  const [viewRows, setViewRows] = useState<Row[]>([]);
  const [stories, setStories] = useState<Row[]>([]);
  const [reports, setReports] = useState<Row[]>([]);
  const [jobs, setJobs] = useState<Row[]>([]);
  const [services, setServices] = useState<Row[]>([]);
  const [projects, setProjects] = useState<Row[]>([]);

  const load = useCallback(async () => {
    setError("");
    const db = createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) {
      setAllowed(false);
      setChecking(false);
      return;
    }
    const role = user.app_metadata?.role;
    const isAdmin = ["owner", "admin", "moderator"].includes(role);
    setAllowed(isAdmin);
    if (!isAdmin) {
      setChecking(false);
      return;
    }

    const [u, p, v, vw, st, r, j, s, pr, memberRows, postRows, videoRows, viewData, storyRows, reportRows, jobRows, serviceRows, projectRows] = await Promise.all([
      db.from("profiles").select("*", { count: "exact", head: true }),
      db.from("posts").select("*", { count: "exact", head: true }),
      db.from("posts").select("*", { count: "exact", head: true }).eq("post_type", "video"),
      db.from("post_views").select("*", { count: "exact", head: true }),
      db.from("stories").select("*", { count: "exact", head: true }),
      db.from("reports").select("*", { count: "exact", head: true }),
      db.from("jobs").select("*", { count: "exact", head: true }),
      db.from("services").select("*", { count: "exact", head: true }),
      db.from("projects").select("*", { count: "exact", head: true }),
      db.from("profiles").select("id,display_name,username,account_type,is_verified,created_at").order("created_at", { ascending: false }).limit(100),
      db.from("posts").select("id,author_id,body,created_at,visibility").order("created_at", { ascending: false }).limit(100),
      db.from("posts").select("id,author_id,body,media,created_at").eq("post_type", "video").order("created_at", { ascending: false }).limit(100),
      db.from("post_views").select("post_id,watched_seconds,completed,created_at").order("created_at", { ascending: false }).limit(1000),
      db.from("stories").select("id,user_id,caption,media_url,media_path,media_type,created_at,expires_at").order("created_at", { ascending: false }).limit(100),
      db.from("reports").select("id,reporter_id,target_type,target_id,reason,details,status,created_at").order("created_at", { ascending: false }).limit(100),
      db.from("jobs").select("id,owner_id,title,organization,status,location,created_at").order("created_at", { ascending: false }).limit(100),
      db.from("services").select("id,owner_id,title,category,status,created_at").order("created_at", { ascending: false }).limit(100),
      db.from("projects").select("id,owner_id,title,project_type,status,created_at").order("created_at", { ascending: false }).limit(100),
    ]);

    const firstError = [u, p, v, vw, st, r, j, s, pr, memberRows, postRows, videoRows, viewData, storyRows, reportRows, jobRows, serviceRows, projectRows].find((x) => x.error)?.error;
    if (firstError) setError(firstError.message);
    setCounts({ users: u.count || 0, posts: p.count || 0, videos: v.count || 0, views: vw.count || 0, stories: st.count || 0, reports: r.count || 0, jobs: j.count || 0, services: s.count || 0, projects: pr.count || 0 });
    setMembers(memberRows.data || []);
    setPosts(postRows.data || []);
    setVideos(videoRows.data || []);
    setViewRows(viewData.data || []);
    setStories(storyRows.data || []);
    setReports(reportRows.data || []);
    setJobs(jobRows.data || []);
    setServices(serviceRows.data || []);
    setProjects(projectRows.data || []);
    setChecking(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function updateReport(id: string, status: string) {
    setBusy(id); setError("");
    const { error } = await createClient().from("reports").update({ status }).eq("id", id);
    if (error) setError(error.message); else await load();
    setBusy("");
  }

  async function updateJob(id: string, status: string) {
    setBusy(id); setError("");
    const { error } = await createClient().from("jobs").update({ status }).eq("id", id);
    if (error) setError(error.message); else await load();
    setBusy("");
  }

  async function updateService(id: string, status: string) {
    setBusy(id); setError("");
    const { error } = await createClient().from("services").update({ status }).eq("id", id);
    if (error) setError(error.message); else await load();
    setBusy("");
  }

  async function updateProject(id: string, status: string) {
    setBusy(id); setError("");
    const { error } = await createClient().from("projects").update({ status }).eq("id", id);
    if (error) setError(error.message); else await load();
    setBusy("");
  }

  async function deleteStory(story:Row) {
    if(!window.confirm("هل تريد حذف هذه القصة وملفها نهائيًا؟"))return;
    setBusy(story.id);setError("");
    const db=createClient();
    if(story.media_path){
      const {error:storageError}=await db.storage.from("story-media").remove([story.media_path]);
      if(storageError){setError(storageError.message);setBusy("");return;}
    }
    const {error}=await db.from("stories").delete().eq("id",story.id);
    if(error)setError(error.message);else await load();
    setBusy("");
  }

  async function deletePost(id: string) {
    if (!window.confirm("هل تريد حذف المنشور نهائيًا؟")) return;
    setBusy(id); setError("");
    const { error } = await createClient().from("posts").delete().eq("id", id);
    if (error) setError(error.message); else await load();
    setBusy("");
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (checking) return <div className="auth-wrap">جارٍ التحقق من صلاحيات المالك...</div>;
  if (!allowed) return <div className="auth-wrap"><div className="auth-card">
    <h2>منطقة إدارة VORQEN</h2>
    <p className="muted">سجّل الدخول بحساب المالك للوصول إلى لوحة التحكم.</p>
    <Link className="btn" href="/login?next=/admin">تسجيل الدخول</Link>
    <p><Link href="/">العودة للمنصة</Link></p>
  </div></div>;

  const statCards = [
    [Users, "الأعضاء", counts.users], [FileText, "المنشورات", counts.posts], [Video, "الفيديوهات", counts.videos], [BarChart3, "مشاهدات الفيديو", counts.views], [Camera, "القصص", counts.stories],
    [Flag, "البلاغات", counts.reports], [Briefcase, "الفرص", counts.jobs], [Store, "الخدمات", counts.services], [Rocket, "المشاريع", counts.projects],
  ] as const;

  const viewSummary = Object.values(viewRows.reduce<Record<string,{post_id:string;views:number;seconds:number;completed:number}>>((acc,row)=>{
    const key=row.post_id;
    if(!acc[key])acc[key]={post_id:key,views:0,seconds:0,completed:0};
    acc[key].views+=1;acc[key].seconds+=row.watched_seconds||0;if(row.completed)acc[key].completed+=1;
    return acc;
  },{})).sort((a,b)=>b.views-a.views).slice(0,20);

  return <>
    <header className="topbar">
      <Link href="/" className="brand">VORQEN<span>.</span></Link>
      <span className="pill">لوحة تحكم المالك</span>
      <div className="top-actions">
        <button className="btn secondary" onClick={() => void load()} aria-label="تحديث"><RefreshCw size={16} /></button>
        <button className="btn secondary" onClick={signOut}><LogOut size={16} /> خروج</button>
        <Link href="/" className="muted">المنصة</Link>
      </div>
    </header>
    <div className="admin-layout">
      <aside className="side">
        {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={"navitem " + (tab === id ? "active" : "")} onClick={() => setTab(id)}><Icon size={18} />{label}</button>)}
        <div className="navitem"><ShieldCheck size={18} />الأمان والصلاحيات</div>
        <div className="navitem"><Settings size={18} />الإعدادات</div>
      </aside>
      <main className="admin-main">
        <div><h1 style={{ margin: "0 0 5px" }}>لوحة المالك</h1><p className="muted">إدارة ومتابعة منصة فوركين</p></div>
        {error && <div className="card" role="alert" style={{ borderColor: "#754444", color: "#ffb5b5" }}>{error}</div>}
        {busy && <p className="muted">جارٍ تنفيذ العملية...</p>}
        {tab === "overview" && <>
          <div className="admin-grid">{statCards.map(([Icon, label, value]) => <div className="stat" key={label}><Icon color="#aaa" /><div className="muted">{label}</div><strong>{value}</strong></div>)}</div>
          <section className="card"><h3>ملخص الإدارة</h3><p className="muted">تقدر تراجع الأعضاء والمنشورات والبلاغات والفرص والخدمات والمشاريع من الأقسام الجانبية.</p><p className="muted">المعروض حاليًا أحدث 100 سجل في كل قسم.</p></section>
        </>}
        {tab === "members" && <section className="card"><h2>الأعضاء ({counts.users})</h2>
          {members.map((m) => <div className="trend" key={m.id}><strong>{m.display_name || "عضو جديد"}</strong><div className="muted">@{m.username || "بدون اسم مستخدم"} · {m.account_type} · {m.is_verified ? "موثّق" : "غير موثّق"}</div></div>)}
          {!members.length && <p className="muted">لا يوجد أعضاء لعرضهم.</p>}
        </section>}
        {tab === "posts" && <section className="card"><h2>المنشورات ({counts.posts})</h2>
          {posts.map((p) => <div className="trend" key={p.id}><div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><strong>{p.body || "منشور وسائط"}</strong><button className="btn secondary" disabled={busy === p.id} onClick={() => void deletePost(p.id)}><Trash2 size={15} /> حذف</button></div><div className="muted">{new Date(p.created_at).toLocaleString("ar-EG")} · {p.visibility}</div></div>)}
          {!posts.length && <p className="muted">لا توجد منشورات.</p>}
        </section>}
        {tab === "videos" && <section className="card"><h2>مراجعة الفيديوهات ({counts.videos})</h2>
          {videos.map((v) => <div className="trend" key={v.id} style={{display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{width:110,height:150,background:"#080808",borderRadius:10,overflow:"hidden",display:"grid",placeItems:"center"}}>{Array.isArray(v.media)&&v.media[0]?.url?<video src={v.media[0].url} controls playsInline preload="metadata" style={{width:"100%",height:"100%",objectFit:"contain"}}/>:<span className="muted">بدون معاينة</span>}</div>
            <div style={{flex:1,minWidth:180}}><strong>{v.body||"فيديو بدون وصف"}</strong><div className="muted">{new Date(v.created_at).toLocaleString("ar-EG")} · {v.author_id}</div><button className="btn secondary" style={{marginTop:10}} disabled={busy===v.id} onClick={()=>void deletePost(v.id)}><Trash2 size={15}/> حذف الفيديو</button></div>
          </div>)}
          {!videos.length&&<p className="muted">لا توجد فيديوهات للمراجعة.</p>}
        </section>}
        {tab === "stories" && <section className="card"><h2>مراجعة القصص ({counts.stories})</h2>
          {stories.map((s)=><div className="trend" key={s.id} style={{display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{width:90,height:130,background:"#080808",borderRadius:10,overflow:"hidden"}}>{s.media_type==="video"?<video src={s.media_url} controls playsInline style={{width:"100%",height:"100%",objectFit:"contain"}}/>:<img src={s.media_url} alt="" style={{width:"100%",height:"100%",objectFit:"contain"}}/>}</div>
            <div style={{flex:1,minWidth:180}}><strong>{s.caption||"قصة بدون وصف"}</strong><div className="muted">{new Date(s.created_at).toLocaleString("ar-EG")} · تنتهي {new Date(s.expires_at).toLocaleString("ar-EG")}</div><button className="btn secondary" style={{marginTop:10}} disabled={busy===s.id} onClick={()=>void deleteStory(s)}><Trash2 size={15}/> حذف القصة</button></div>
          </div>)}
          {!stories.length&&<p className="muted">لا توجد قصص للمراجعة.</p>}
        </section>}
        {tab === "analytics" && <section className="card"><h2>تحليلات المشاهدة</h2>
          <p className="muted">إجمالي المشاهدات المسجلة: {counts.views} · يعرض أعلى 20 فيديو حسب المشاهدات ضمن آخر 1000 سجل.</p>
          {viewSummary.map((v,i)=><div className="trend" key={v.post_id} style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
            <div><strong>#{i+1} · فيديو {v.post_id.slice(0,8)}</strong><div className="muted">متوسط المشاهدة: {Math.round(v.seconds/v.views)} ثانية · إكمالات: {v.completed}</div></div>
            <span className="pill">{v.views} مشاهدة</span>
          </div>)}
          {!viewSummary.length&&<p className="muted">لا توجد بيانات مشاهدة مسجلة حتى الآن.</p>}
        </section>}
        {tab === "reports" && <section className="card"><h2>البلاغات ({counts.reports})</h2>
          {reports.map((r) => <div className="trend" key={r.id}><strong>{r.reason}</strong><div className="muted">{r.target_type} · {r.details || "بدون تفاصيل"} · {new Date(r.created_at).toLocaleString("ar-EG")}</div><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button className="btn secondary" disabled={busy === r.id} onClick={() => void updateReport(r.id, "reviewing")}>قيد المراجعة</button><button className="btn secondary" disabled={busy === r.id} onClick={() => void updateReport(r.id, "resolved")}><Check size={15} /> تم الحل</button><button className="btn secondary" disabled={busy === r.id} onClick={() => void updateReport(r.id, "dismissed")}><X size={15} /> رفض البلاغ</button><span className="pill">{r.status}</span></div></div>)}
          {!reports.length && <p className="muted">لا توجد بلاغات.</p>}
        </section>}
        {tab === "jobs" && <section className="card"><h2>الفرص ({counts.jobs})</h2>
          {jobs.map((j) => <div className="trend" key={j.id}><strong>{j.title}</strong><div className="muted">{j.organization || "بدون جهة"} · {j.location || "عن بُعد/غير محدد"} · {new Date(j.created_at).toLocaleDateString("ar-EG")}</div><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button className="btn secondary" disabled={busy === j.id} onClick={() => void updateJob(j.id, "published")}>نشر</button><button className="btn secondary" disabled={busy === j.id} onClick={() => void updateJob(j.id, "rejected")}>رفض</button><button className="btn secondary" disabled={busy === j.id} onClick={() => void updateJob(j.id, "closed")}>إغلاق</button><span className="pill">{j.status}</span></div></div>)}
          {!jobs.length && <p className="muted">لا توجد فرص.</p>}
        </section>}
        {tab === "services" && <section className="card"><h2>الخدمات ({counts.services})</h2>
          {services.map((s) => <div className="trend" key={s.id}><strong>{s.title}</strong><div className="muted">{s.category} · {new Date(s.created_at).toLocaleDateString("ar-EG")}</div><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button className="btn secondary" disabled={busy === s.id} onClick={() => void updateService(s.id, "published")}>إظهار</button><button className="btn secondary" disabled={busy === s.id} onClick={() => void updateService(s.id, "hidden")}>إخفاء</button><button className="btn secondary" disabled={busy === s.id} onClick={() => void updateService(s.id, "removed")}>إزالة</button><span className="pill">{s.status}</span></div></div>)}
          {!services.length && <p className="muted">لا توجد خدمات.</p>}
        </section>}
        {tab === "projects" && <section className="card"><h2>المشاريع ({counts.projects})</h2>
          {projects.map((p) => <div className="trend" key={p.id}><strong>{p.title}</strong><div className="muted">{p.project_type} · {new Date(p.created_at).toLocaleDateString("ar-EG")}</div><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button className="btn secondary" disabled={busy === p.id} onClick={() => void updateProject(p.id, "published")}>نشر</button><button className="btn secondary" disabled={busy === p.id} onClick={() => void updateProject(p.id, "rejected")}>رفض</button><button className="btn secondary" disabled={busy === p.id} onClick={() => void updateProject(p.id, "completed")}>مكتمل</button><span className="pill">{p.status}</span></div></div>)}
          {!projects.length && <p className="muted">لا توجد مشاريع.</p>}
        </section>}
      </main>
    </div>
  </>;
}
