const CACHE_NAME = 'phono44-cache-v1.5';
const AUDIO_CACHE = 'phono44-audio-v1.5';
const BASE_PATH = new URL('./', self.registration.scope).pathname;
const SHELL_ASSETS = [
  BASE_PATH,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}favicon.svg`,
  `${BASE_PATH}manifest.webmanifest`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== AUDIO_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. 音频资源：Cache-First（播放过一次后永久离线秒播）
  if (url.pathname.startsWith(`${BASE_PATH}audio/`)) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const fresh = await fetch(request);
        if (fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      }),
    );
    return;
  }

  // 2. 页面导航：Network-First（优先获取最新版，离线回退缓存外壳）
  if (request.mode === 'navigate') {
    const indexUrl = `${BASE_PATH}index.html`;
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(indexUrl, copy));
          }
          return res;
        })
        .catch(() => caches.match(indexUrl)),
    );
    return;
  }

  // 3. 静态 JS/CSS/SVG：Stale-While-Revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached ?? networkPromise;
    }),
  );
});
