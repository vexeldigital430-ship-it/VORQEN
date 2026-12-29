"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Camera, CameraOff, Images, RotateCcw, Video, Square, X, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MAX_SIZE = 50 * 1024 * 1024;

export default function CreateCameraPage() {
  const db = useMemo(() => createClient(), []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [user, setUser] = useState<any>(null);
  const [cameraError, setCameraError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => { void db.auth.getUser().then(({ data }) => setUser(data.user)); }, [db]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (mode: "user" | "environment" = facing) => {
    setCameraError("");
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("الكاميرا غير مدعومة هنا. افتح الصفحة من التطبيق أو متصفح حديث، أو اختار فيديو من المعرض.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: { ideal: mode }, width: { ideal: 1080 }, height: { ideal: 1920 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setCameraError("لم نتمكن من فتح الكاميرا. اسمح للمتصفح باستخدام الكاميرا والميكروفون، أو اختار من المعرض.");
    }
  }, [facing, stopCamera]);

  useEffect(() => {
    void startCamera("user");
    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(next: File | null) {
    setError("");
    if (!next) return;
    if (!next.type.startsWith("video/")) { setError("اختار ملف فيديو من المعرض."); return; }
    if (next.size > MAX_SIZE) { setError("حجم الفيديو أكبر من الحد المسموح (50 ميجابايت)."); return; }
    setFile(next);
    stopCamera();
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || !window.MediaRecorder) {
      setCameraError("تسجيل الفيديو غير مدعوم على هذا الجهاز. اختار فيديو من المعرض.");
      return;
    }
    const mimeType = ["video/mp4;codecs=h264,aac", "video/webm;codecs=vp9,opus", "video/webm"]
      .find(type => MediaRecorder.isTypeSupported(type));
    try {
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const type = recorder.mimeType || "video/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size > MAX_SIZE) { setError("الفيديو أكبر من 50 ميجابايت. سجل مقطعًا أقصر."); return; }
        const extension = type.includes("mp4") ? "mp4" : "webm";
        setFile(new File([blob], "vorqen-video-" + Date.now() + "." + extension, { type }));
        stopCamera();
      };
      recorder.start(500);
      setSeconds(0);
      setRecording(true);
      setError("");
    } catch {
      setCameraError("تعذر بدء التسجيل على هذا الجهاز.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
  }

  async function publish() {
    if (!user) { window.location.href = "/login?next=/create/camera"; return; }
    if (!file || busy) return;
    setBusy(true); setError("");
    let uploadedPath = "";
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      uploadedPath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
      const { error: uploadError } = await db.storage.from("post-media").upload(uploadedPath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("تعذر رفع الفيديو: " + uploadError.message);
      const { data: publicFile } = db.storage.from("post-media").getPublicUrl(uploadedPath);
      const { error: insertError } = await db.from("posts").insert({
        author_id: user.id, body: caption.trim(),
        media: [{ url: publicFile.publicUrl, path: uploadedPath, mimeType: file.type, name: file.name }],
        post_type: "video", visibility: "public"
      });
      if (insertError) throw new Error("تم رفع الفيديو لكن تعذر نشره: " + insertError.message);
      setFile(null); setCaption(""); setError("");
      alert("تم نشر الفيديو بنجاح.");
      window.location.href = "/videos";
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء نشر الفيديو.");
      if (uploadedPath) await db.storage.from("post-media").remove([uploadedPath]);
    } finally { setBusy(false); }
  }

  const buttonStyle = { border: "1px solid #444", borderRadius: 999, background: "#171717", color: "#fff", padding: "12px 16px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer", font: "inherit" };

  return <main dir="rtl" style={{ minHeight: "100dvh", background: "#050505", color: "#fff", padding: "12px 14px 32px" }}>
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 2px 14px" }}>
        <Link href="/" aria-label="إغلاق" style={{ color: "#fff" }}><X size={25}/></Link>
        <strong style={{ fontSize: 17 }}>إنشاء على VORQEN</strong>
        <Link href="/create/story" style={{ color: "#bbb", textDecoration: "none", fontSize: 14 }}>قصة</Link>
      </header>

      <section style={{ position: "relative", width: "100%", maxWidth: 480, margin: "0 auto", height: "min(70dvh,720px)", minHeight: 390, overflow: "hidden", borderRadius: 22, background: "#151515", border: "1px solid #292929" }}>
        {preview ? <video src={preview} controls autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}/> :
          <video ref={videoRef} autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }}/>}
        {!file && !cameraError && !recording && <div style={{ position: "absolute", top: 14, left: 14, color: "#ddd", background: "#0009", borderRadius: 30, padding: "7px 12px", fontSize: 12 }}>الكاميرا جاهزة</div>}
        {recording && <div style={{ position: "absolute", top: 16, right: 16, display: "flex", alignItems: "center", gap: 8, background: "#000b", padding: "8px 12px", borderRadius: 30 }}><span style={{ width: 9, height: 9, borderRadius: 9, background: "#f44" }}/> REC {String(Math.floor(seconds / 60)).padStart(2,"0")}:{String(seconds % 60).padStart(2,"0")}</div>}
        {cameraError && <div role="alert" style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", padding: 24, color: "#ddd", gap: 14 }}><CameraOff size={38} style={{ margin: "auto" }}/><p>{cameraError}</p><button style={buttonStyle} onClick={() => void startCamera(facing)}>السماح بالكاميرا والمحاولة مجددًا</button></div>}
        {file && <button onClick={() => { setFile(null); void startCamera(facing); }} style={{ ...buttonStyle, position: "absolute", top: 12, left: 12 }}><X size={17}/> إعادة التصوير</button>}
      </section>

      {!file && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 28, padding: "22px 0" }}>
        <button aria-label="اختيار من المعرض" onClick={() => fileInputRef.current?.click()} style={{ ...buttonStyle, width: 52, height: 52, padding: 0 }}><Images size={23}/></button>
        <button aria-label={recording ? "إيقاف التسجيل" : "بدء التسجيل"} onClick={recording ? stopRecording : startRecording} style={{ width: 78, height: 78, borderRadius: 50, border: "5px solid #ddd", background: recording ? "#e33" : "#fff", color: recording ? "#fff" : "#000", display: "grid", placeItems: "center", cursor: "pointer" }}>{recording ? <Square size={27} fill="currentColor"/> : <span style={{ width: 57, height: 57, borderRadius: 50, border: "3px solid #111" }}/>}</button>
        <button aria-label="تبديل الكاميرا" disabled={recording} onClick={() => { const next = facing === "user" ? "environment" : "user"; setFacing(next); void startCamera(next); }} style={{ ...buttonStyle, width: 52, height: 52, padding: 0, opacity: recording ? .4 : 1 }}><RotateCcw size={22}/></button>
      </div>}

      <input ref={fileInputRef} type="file" accept="video/*" capture="environment" onChange={e => chooseFile(e.target.files?.[0] || null)} hidden/>

      {file && <section style={{ maxWidth: 480, margin: "16px auto", background: "#111", border: "1px solid #292929", borderRadius: 18, padding: 16 }}>
        <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>اكتب وصف الفيديو</label>
        <textarea value={caption} onChange={e => setCaption(e.target.value)} rows={3} maxLength={2200} placeholder="اكتب وصفًا أو هاشتاجات..." style={{ width: "100%", boxSizing: "border-box", resize: "vertical", background: "#080808", color: "#fff", border: "1px solid #444", borderRadius: 12, padding: 12, font: "inherit" }}/>
        {!user && <p style={{ color: "#aaa", fontSize: 13 }}>سجّل الدخول أولًا للنشر.</p>}
        {error && <p role="alert" style={{ color: "#ffaaaa" }}>{error}</p>}
        <button onClick={() => void publish()} disabled={busy} style={{ width: "100%", marginTop: 12, padding: 14, border: 0, borderRadius: 12, background: "#f5f5f5", color: "#080808", fontWeight: 800, cursor: "pointer", opacity: busy ? .6 : 1 }}>{busy ? "جارٍ النشر..." : "التالي — نشر الفيديو"}</button>
      </section>}
    </div>
  </main>;
}
