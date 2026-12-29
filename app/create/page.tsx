import Link from "next/link";
import { ArrowRight, Clapperboard, Images } from "lucide-react";

export default function CreateHubPage() {
  return <main dir="rtl" style={{ minHeight: "100dvh", background: "#080808", color: "#f5f5f5", padding: "24px 16px" }}>
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <Link href="/" style={{ color: "#aaa", display: "inline-flex", gap: 8, alignItems: "center", textDecoration: "none" }}><ArrowRight size={18}/> العودة للرئيسية</Link>
      <h1 style={{ fontSize: 30, margin: "32px 0 8px" }}>إنشاء محتوى</h1>
      <p style={{ color: "#999", marginTop: 0 }}>اختار نوع المحتوى اللي تحب تشاركه على VORQEN.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 14, marginTop: 28 }}>
        <Link href="/create/video" style={{ minHeight: 190, padding: 22, borderRadius: 20, border: "1px solid #383838", background: "linear-gradient(145deg,#202020,#101010)", color: "white", textDecoration: "none", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <Clapperboard size={32}/><div><h2 style={{ margin: "18px 0 6px" }}>إنشاء فيديو</h2><span style={{ color: "#aaa" }}>شارك فيديو جديد مع المجتمع</span></div>
        </Link>
        <Link href="/create/story" style={{ minHeight: 190, padding: 22, borderRadius: 20, border: "1px solid #383838", background: "linear-gradient(145deg,#202020,#101010)", color: "white", textDecoration: "none", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <Images size={32}/><div><h2 style={{ margin: "18px 0 6px" }}>إنشاء قصة</h2><span style={{ color: "#aaa" }}>شارك لحظة تختفي بعد 24 ساعة</span></div>
        </Link>
      </div>
    </div>
  </main>;
}
