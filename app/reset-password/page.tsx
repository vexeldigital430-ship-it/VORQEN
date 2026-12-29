"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const db = useMemo(() => createClient(), []);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    db.auth.getSession().then(({ data }) => { if (active) setReady(!!data.session); });
    const { data: listener } = db.auth.onAuthStateChange((event, session) => {
      if (active && (event === "PASSWORD_RECOVERY" || session)) setReady(true);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [db]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{8,}$/.test(password)) {
      setError("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل، وحرف كبير وصغير ورقم ورمز.");
      return;
    }
    if (password !== confirm) { setError("كلمتا المرور غير متطابقتين."); return; }
    setBusy(true); setError(""); setMessage("");
    const { error: updateError } = await db.auth.updateUser({ password });
    if (updateError) setError(updateError.message);
    else {
      setMessage("تم تحديث كلمة المرور بنجاح.");
      setTimeout(() => router.push("/login"), 1200);
    }
    setBusy(false);
  }

  return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <div className="brand" style={{ textAlign: "center" }}>VORQEN<span>.</span></div>
    <h2>تعيين كلمة مرور جديدة</h2>
    {!ready ? <p className="muted">افتح رابط الاستعادة الذي وصلك على بريدك الإلكتروني، ثم ارجع لهذه الصفحة.</p> : <>
      <label>كلمة المرور الجديدة</label>
      <input className="field" type="password" minLength={8} required pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}" title="8 أحرف على الأقل مع حرف كبير وصغير ورقم ورمز" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <label>تأكيد كلمة المرور</label>
      <input className="field" type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#ddd" }}>{message}</p>}
      <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}</button>
    </>}
    <p><Link className="muted" href="/login">العودة لتسجيل الدخول</Link></p>
  </form></main>;
}
