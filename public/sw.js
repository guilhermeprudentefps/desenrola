/*
 * Service worker do DESENROLA — estratégia de cache SEGURA:
 *  - Páginas (navegação): sempre da rede. NUNCA guardadas, porque têm dados da conta.
 *    Sem rede → página /offline (estática, sem dados), nunca uma cópia antiga apresentada como atual.
 *  - /_next/static/* e /icons/*: arquivos com hash/imutáveis → cache primeiro.
 *  - Todo o resto (dados RSC, Server Actions, Supabase, outras origens): não interceptado.
 */
const VERSION = "v1";
const STATIC_CACHE = `desenrola-static-${VERSION}`;
const OFFLINE_CACHE = `desenrola-offline-${VERSION}`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("desenrola-") && k !== STATIC_CACHE && k !== OFFLINE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE })) ?? Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok && res.type === "basic") cache.put(request, res.clone());
        return res;
      }),
    );
  }
});
