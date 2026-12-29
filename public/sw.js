const CACHE_VERSION = "vorqen-offline-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || request.mode !== "navigate") return;

  event.respondWith(
    fetch(request).catch(() => new Response(
      "<!doctype html><html lang='ar' dir='rtl'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>VORQEN</title><body style='margin:0;background:#080808;color:#f5f5f5;font-family:Arial,sans-serif;display:grid;min-height:100vh;place-items:center;text-align:center'><main><h1>VORQEN</h1><p>لا يوجد اتصال بالإنترنت حاليًا.</p><p>اتصل بالإنترنت ثم أعد المحاولة.</p></main></body></html>",
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    ))
  );
});
