"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(""); setError("");
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    if (resetError) setError(resetError.message);
    else setMessage("لو البريد مسجل عندنا، هيوصلك رابط لإعادة تعيين كلمة المرور.");
    setBusy(false);
  }

  return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <div className="brand" style={{ textAlign: "center" }}>VORQEN<span>.</span></div>
    <h2>استعادة كلمة المرور</h2>
    <p className="muted">اكتب بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين.</p>
    <label>البريد الإلكتروني</label>
    <input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
    {error && <p role="alert" style={{ color: "#ffb5b5" }}>{error}</p>}
    {message && <p role="status" style={{ color: "#ddd" }}>{message}</p>}
    <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "جارٍ الإرسال..." : "إرسال رابط الاستعادة"}</button>
    <p><Link className="muted" href="/login">العودة لتسجيل الدخول</Link></p>
  </form></main>;
}
