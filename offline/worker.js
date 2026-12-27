// Service worker: lets the site open without a connection. vite.config.ts fills in the two
// placeholders at build time. Boards and photos live in IndexedDB and are never touched here.

const VERSION = '__VERSION__';
const FILES = __FILES__;
const APP_CACHE = `mip2027-app-${VERSION}`;
const FONT_CACHE = 'mip2027-fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SLOW_NETWORK_MS = 4000;

const isFont = (url) => FONT_HOSTS.includes(new URL(url).hostname);

self.addEventListener('install', (event) => {
  // "reload" skips the browser's own cache, which could still hold the previous index.html
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(APP_CACHE).then((cache) => cache.addAll(requests)));
});

// A new version waits until the old one's tabs are closed, so an open page keeps its files.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('mip2027-app-') && name !== APP_CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function openPage(request) {
  const cached = () => caches.match('./index.html', { cacheName: APP_CACHE });
  const fromNetwork = fetch(request);
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_NETWORK_MS));
  try {
    const response = await Promise.race([fromNetwork, slow]);
    if (response?.ok) return response;
  } catch {
    // Offline
  }
  return (await cached()) ?? fromNetwork;
}

async function fetchFont(url) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (response.ok) await cache.put(url, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (isFont(request.url)) event.respondWith(fetchFont(request.url));
  else if (request.url.startsWith(self.registration.scope)) {
    event.respondWith(
      caches.match(request, { cacheName: APP_CACHE }).then((hit) => hit ?? fetch(request)),
    );
  }
});

// The first visit loads its fonts before this worker exists, so the page names them afterwards.
self.addEventListener('message', (event) => {
  const urls = event.data?.type === 'keep-fonts' ? event.data.urls : [];
  event.waitUntil(Promise.allSettled(urls.filter(isFont).map(fetchFont)));
});
