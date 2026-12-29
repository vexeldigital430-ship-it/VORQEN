"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Send, MessageCircle, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Person = { id: string; display_name: string; username: string | null; avatar_url?: string | null };
type Message = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

export default function MessagesPage() {
  const db = useMemo(() => createClient(), []);
  const [user, setUser] = useState<any>(null);
  const [conversations, setConversations] = useState<{ person: Person; last: Message }[]>([]);
  const [partner, setPartner] = useState<Person | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [typing,setTyping]=useState(false);
  const typingChannelRef=useRef<any>(null);
  const typingTimerRef=useRef<ReturnType<typeof setTimeout>|null>(null);

  async function loadInbox() {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { window.location.href = "/login?next=/messages"; return; }
    setUser(auth.user);
    const [sent, received] = await Promise.all([
      db.from("messages").select("id,sender_id,recipient_id,body,created_at,read_at").eq("sender_id", auth.user.id).order("created_at", { ascending: false }).limit(200),
      db.from("messages").select("id,sender_id,recipient_id,body,created_at,read_at").eq("recipient_id", auth.user.id).order("created_at", { ascending: false }).limit(200),
    ]);
    if (sent.error || received.error) setError((sent.error || received.error)?.message || "تعذر تحميل الرسائل.");
    const all = [...(sent.data || []), ...(received.data || [])] as Message[];
    all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const latestByPerson = new Map<string, Message>();
    for (const m of all) {
      const other = m.sender_id === auth.user.id ? m.recipient_id : m.sender_id;
      if (!latestByPerson.has(other)) latestByPerson.set(other, m);
    }
    const ids = [...latestByPerson.keys()];
    if (ids.length) {
      const { data: people } = await db.from("profiles").select("id,display_name,username,avatar_url").in("id", ids);
      const byId = new Map((people || []).map((p: any) => [p.id, p]));
      setConversations(ids.flatMap((id) => byId.has(id) ? [{ person: byId.get(id) as Person, last: latestByPerson.get(id)! }] : []));
    } else setConversations([]);
    setLoading(false);
  }

  async function openThread(person: Person) {
    if (!user) return;
    setPartner(person); setError("");
    const filter = "and(sender_id.eq." + user.id + ",recipient_id.eq." + person.id + "),and(sender_id.eq." + person.id + ",recipient_id.eq." + user.id + ")";
    const { data, error: e } = await db.from("messages")
      .select("id,sender_id,recipient_id,body,created_at,read_at")
      .or(filter).order("created_at", { ascending: true }).limit(300);
    if (e) setError(e.message);
    setMessages((data || []) as Message[]);
    await db.from("messages").update({ read_at: new Date().toISOString() })
      .eq("sender_id", person.id).eq("recipient_id", user.id).is("read_at", null);
    void loadInbox();
  }

  async function findPeople(e: React.FormEvent) {
    e.preventDefault();
    const term = search.trim().replace(/^@/, "");
    if (!term) { setResults([]); return; }
    const { data, error: e2 } = await db.from("profiles")
      .select("id,display_name,username,avatar_url")
      .ilike("username", term).neq("id", user?.id || "").limit(10);
    if (e2) setError(e2.message);
    setResults((data || []) as Person[]);
    if (!data?.length) setError("لم يتم العثور على حساب بهذا الاسم.");
  }

  function handleDraftChange(value:string){
    setDraft(value);
    if(!partner||!user||!typingChannelRef.current)return;
    void typingChannelRef.current.send({type:"broadcast",event:"typing",payload:{userId:user.id,typing:true}});
    if(typingTimerRef.current)clearTimeout(typingTimerRef.current);
    typingTimerRef.current=setTimeout(()=>{
      void typingChannelRef.current?.send({type:"broadcast",event:"typing",payload:{userId:user.id,typing:false}});
    },1400);
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!partner || !user || !body || sending) return;
    setSending(true); setError("");
    const { data, error: e2 } = await db.from("messages")
      .insert({ sender_id: user.id, recipient_id: partner.id, body })
      .select("id,sender_id,recipient_id,body,created_at,read_at").single();
    if (e2) setError(e2.message);
    else { setMessages((old) => [...old, data as Message]); setDraft(""); void typingChannelRef.current?.send({type:"broadcast",event:"typing",payload:{userId:user.id,typing:false}}); void loadInbox(); }
    setSending(false);
  }

  useEffect(() => {
    let channel: any = null;
    let typingChannel: any = null;
    let cancelled = false;

    async function setupRealtime() {
      await loadInbox();
      const { data: auth } = await db.auth.getUser();
      if (!auth.user || cancelled) return;

      channel = db.channel("messages:" + auth.user.id)
        .on("postgres_changes", {
          event: "INSERT", schema: "public", table: "messages",
          filter: "recipient_id=eq." + auth.user.id,
        }, (payload) => {
          const message = payload.new as Message;
          if (partner?.id === message.sender_id) {
            setMessages((old) => old.some((item) => item.id === message.id) ? old : [...old, message]);
          }
          void loadInbox();
        })
        .on("postgres_changes", {
          event: "INSERT", schema: "public", table: "messages",
          filter: "sender_id=eq." + auth.user.id,
        }, (payload) => {
          const message = payload.new as Message;
          if (partner?.id === message.recipient_id) {
            setMessages((old) => old.some((item) => item.id === message.id) ? old : [...old, message]);
          }
          void loadInbox();
        })
        .on("postgres_changes", {
          event: "UPDATE", schema: "public", table: "messages",
          filter: "sender_id=eq." + auth.user.id,
        }, (payload) => {
          const updated = payload.new as Message;
          setMessages(old=>old.map(item=>item.id===updated.id?{...item,...updated}:item));
        })
        .subscribe();

      if(partner){
        const room=[auth.user.id,partner.id].sort().join(":");
        typingChannel=db.channel("typing:"+room)
          .on("broadcast",{event:"typing"},(payload)=>{
            if(payload.payload?.userId!==auth.user.id)setTyping(!!payload.payload?.typing);
          })
          .subscribe();
        typingChannelRef.current=typingChannel;
      }
    }

    void setupRealtime();
    return () => {
      cancelled = true;
      if (channel) void db.removeChannel(channel);
      if (typingChannel) void db.removeChannel(typingChannel);
      typingChannelRef.current=null;
      if(typingTimerRef.current)clearTimeout(typingTimerRef.current);
      setTyping(false);
    };
  }, [db, partner?.id]);

  return <div className="shell" style={{ maxWidth: 1100, paddingBottom: 60 }}>
    <header className="topbar" style={{ margin: "0 -22px 22px" }}><Link href="/" className="brand">VORQEN<span>.</span></Link><Link href="/" className="navitem"><ArrowRight size={17} /> الرئيسية</Link></header>
    <div className="card" style={{ marginBottom: 16 }}><h1 style={{ margin: 0 }}><MessageCircle size={23} style={{ verticalAlign: "middle" }} /> الرسائل الخاصة</h1><p className="muted">محادثات مباشرة بين أعضاء فوركين.</p></div>
    {error && <div className="card" role="alert" style={{ color: "#ffb5b5", marginBottom: 12 }}>{error}</div>}
    <div style={{ display: "grid", gridTemplateColumns: "minmax(230px, 0.8fr) minmax(0, 1.6fr)", gap: 14 }}>
      <aside className="card">
        <form onSubmit={findPeople} style={{ display: "flex", gap: 7 }}>
          <input className="field" style={{ margin: 0, minWidth: 0 }} placeholder="ابحث باسم المستخدم..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn" aria-label="بحث"><Search size={16} /></button>
        </form>
        {results.map((person) => <button key={person.id} className="navitem" style={{ width: "100%", border: 0, background: "transparent", textAlign: "right" }} onClick={() => { setResults([]); setSearch(""); void openThread(person); }}>
          <span className="avatar" style={{ overflow: "hidden" }}>{person.avatar_url ? <img src={person.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (person.display_name?.[0] || "V")}</span><span>{person.display_name}<small className="muted" style={{ display: "block" }}>@{person.username}</small></span>
        </button>)}
        <h3>محادثاتك</h3>
        {loading ? <p className="muted">جارٍ التحميل...</p> : conversations.length ? conversations.map((c) => <button key={c.person.id} className={"navitem " + (partner?.id === c.person.id ? "active" : "")} style={{ width: "100%", border: 0, textAlign: "right" }} onClick={() => void openThread(c.person)}>
          <span className="avatar" style={{ overflow: "hidden" }}>{c.person.avatar_url ? <img src={c.person.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (c.person.display_name?.[0] || "V")}</span><span style={{ minWidth: 0, overflow: "hidden" }}><strong>{c.person.display_name}</strong><small className="muted" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.last.body}</small></span>
        </button>) : <p className="muted">لا توجد محادثات بعد. ابحث عن اسم مستخدم لبدء محادثة.</p>}
      </aside>
      <section className="card" style={{ minHeight: 500, display: "flex", flexDirection: "column" }}>
        {partner ? <>
          <div style={{ borderBottom: "1px solid #292929", paddingBottom: 12, display: "flex", alignItems: "center", gap: 10 }}>
            <div className="avatar" style={{ overflow: "hidden" }}>{partner.avatar_url ? <img src={partner.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (partner.display_name?.[0] || "V")}</div><div><strong>{partner.display_name}</strong><div className="muted">@{partner.username}</div></div>
            <button className="btn secondary" style={{ marginRight: "auto" }} onClick={() => void openThread(partner)}><RefreshCw size={15} /></button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "14px 0", display: "flex", flexDirection: "column", gap: 9, minHeight: 330 }}>
            {messages.length ? messages.map((m) => <div key={m.id} style={{ alignSelf: m.sender_id === user?.id ? "flex-start" : "flex-end", maxWidth: "82%", background: m.sender_id === user?.id ? "#292929" : "#e7e7e7", color: m.sender_id === user?.id ? "#fff" : "#111", borderRadius: 14, padding: "10px 13px" }}>
              <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>{m.body}</div><small style={{ opacity: 0.65 }}>{new Date(m.created_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}{m.sender_id===user?.id?(m.read_at?" · مقروءة":" · تم الإرسال"):""}</small>
            </div>) : <p className="muted" style={{ textAlign: "center", margin: "auto" }}>ابدأ المحادثة برسالتك الأولى.</p>}
          </div>
          {typing&&<div className="muted" style={{padding:"4px 0"}}>يكتب الآن...</div>}
          <form onSubmit={sendMessage} style={{ display: "flex", gap: 8, borderTop: "1px solid #292929", paddingTop: 12 }}>
            <input className="field" style={{ margin: 0, flex: 1 }} maxLength={5000} placeholder="اكتب رسالتك..." value={draft} onChange={(e) => handleDraftChange(e.target.value)} />
            <button className="btn" disabled={sending || !draft.trim()}><Send size={17} /></button>
          </form>
        </> : <div style={{ margin: "auto", textAlign: "center" }}><MessageCircle size={38} /><h3>اختر محادثة</h3><p className="muted">أو ابحث عن عضو باسم المستخدم لبدء محادثة جديدة.</p></div>}
      </section>
    </div>
  </div>;
}
