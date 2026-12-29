import type { Metadata, Viewport } from "next";
import PwaRegister from "./pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "VORQEN | افتح باب المستقبل",
  description: "مجتمع فوركين — تواصل، تعلّم، اعمل، وابدأ مشروعك.",
  manifest: "/manifest.webmanifest",
  applicationName: "VORQEN",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "VORQEN" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#080808",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><PwaRegister />{children}</body></html>;
}
