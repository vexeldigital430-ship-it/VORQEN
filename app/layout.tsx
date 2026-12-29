import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "VORQEN | افتح باب المستقبل", description: "مجتمع فوركين — تواصل، تعلّم، اعمل، وابدأ مشروعك." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }
