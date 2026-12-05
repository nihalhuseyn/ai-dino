// =====================================================================
// sw.js — "service worker": internet gedəndə saytın açılmasını təmin edir
//
// Məntiq ("əvvəl internet, olmasa yaddaş"):
//   internet varsa → faylı serverdən al və surətini yaddaşa yaz
//   internet yoxdursa → faylı yaddaşdan ver
// =====================================================================

const CACHE = "ai-dino-v2";
const FILES = ["/", "/index.html", "/game.js", "/creator.js"];

// Quraşdırılanda əsas faylları dərhal yaddaşa yazırıq
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("fetch", (event) => {
  // AI sorğularını və GET olmayanları yaddaşa yazmırıq
  if (event.request.method !== "GET" || event.request.url.includes("/api/")) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
