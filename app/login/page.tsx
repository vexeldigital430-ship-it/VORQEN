"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{8,}$/.test(password)) {
      setError("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل، وحرف كبير وصغير ورقم ورمز.");
      return;
    }
    setBusy(true);
    setError("");
    const db = createClient();
    const result = mode === "login"
      ? await db.auth.signInWithPassword({ email, password })
      : await db.auth.signUp({ email, password, options: { data: { display_name: name } } });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (mode === "signup" && !result.data.session) {
      setError("تم إنشاء الحساب. راجع بريدك الإلكتروني لتأكيد التسجيل.");
      return;
    }
    const next = new URLSearchParams(window.location.search).get("next");
    router.push(next === "/admin" ? "/admin" : "/");
    router.refresh();
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand" style={{ textAlign: "center", marginBottom: 8 }}>VORQEN<span>.</span></div>
        <p className="muted" style={{ textAlign: "center", marginBottom: 25 }}>افتح باب المستقبل</p>
        <h2>{mode === "login" ? "تسجيل الدخول" : "انضم إلى فوركين"}</h2>
        {mode === "signup" && <>
          <label>الاسم الظاهر</label>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        </>}
        <label>البريد الإلكتروني</label>
        <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <label>كلمة المرور</label>
        <input className="field" type="password" minLength={8} pattern={mode === "signup" ? "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}" : undefined} title="8 أحرف على الأقل مع حرف كبير وصغير ورقم ورمز" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {mode === "login" && <p style={{ textAlign: "left", marginTop: -8 }}><Link className="muted" href="/forgot-password">نسيت كلمة المرور؟</Link></p>}
        {error && <p role="alert" style={{ color: "#ddd", fontSize: 13 }}>{error}</p>}
        <button className="btn" style={{ width: "100%", marginTop: 8 }} disabled={busy}>
          {busy ? "جارٍ التنفيذ..." : mode === "login" ? "دخول" : "إنشاء حساب"}
        </button>
        <button type="button" className="btn secondary" style={{ width: "100%", marginTop: 10 }} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}>
          {mode === "login" ? "إنشاء حساب جديد" : "لديك حساب؟ تسجيل الدخول"}
        </button>
      </form>
    </main>
  );
}
