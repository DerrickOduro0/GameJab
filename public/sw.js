// Keeps the app's own files on the phone and shows a friendly page with no signal.
// Pages themselves are never stored, so scores are never stale.
const CACHE = "gamejab-v3";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (location.search === "?dev") return; // while building the site, always use fresh files
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") return e.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy))); }
      return res;
    })));
  }
});

// Phone alerts
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data?.json() ?? {}; } catch {}
  e.waitUntil(self.registration.showNotification("GameJab", {
    body: data.body ?? "Something new is waiting for you.", icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: data.tag, renotify: Boolean(data.again && data.tag), data: { href: data.href ?? "/notifications" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.href ?? "/", location.origin);
  if (url.origin !== location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (open) => {
    const tab = open.find((c) => c.visibilityState === "visible") ?? open[0];
    if (!tab) return self.clients.openWindow(url.href);
    await tab.focus();
    return tab.navigate(url.href).catch(() => self.clients.openWindow(url.href));
  }));
});
