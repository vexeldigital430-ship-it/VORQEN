"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      // Keep the app installable without making network-only features appear cached.
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // The website remains fully usable if offline support is unavailable.
      });
    }
  }, []);
  return null;
}
