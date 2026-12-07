/* 리니지M 시세 — 서비스 워커
 * 정책
 *  - data.js      : Network-First (온라인이면 항상 최신 시세, 실패/지연 시에만 캐시)
 *  - 나머지 정적  : Stale-While-Revalidate (캐시로 즉시 표시 후 백그라운드 갱신)
 */
const VERSION = 'v8';
const CORE_CACHE = `linm-core-${VERSION}`;
const DATA_CACHE = `linm-data-${VERSION}`;
const RUNTIME_CACHE = `linm-runtime-${VERSION}`;

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];

const DATA_TIMEOUT = 4000; // ms — 이보다 느리면 캐시 시세를 먼저 보여줌
// v6: 전량 수집(판매 2,532·체결 1,289) · A/B/C 티어 · 백테스트 오차 공개 · v5 판정은 참고 병기 (2026-12-05)
// v7: 판정 요약 배지를 터치 필터 버튼으로 — 누르면 해당 매물만, 다시 누르면 해제 (2026-12-05)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    // 일부 파일이 실패해도 설치는 계속 (개별 처리)
    await Promise.all(CORE_ASSETS.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ));
    // 설치 직후 바로 오프라인이 되어도 열리도록 시세 데이터도 한 번 받아 둔다
    const dataCache = await caches.open(DATA_CACHE);
    await dataCache.add(new Request('./data.js', { cache: 'reload' })).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([CORE_CACHE, DATA_CACHE, RUNTIME_CACHE]);
    const names = await caches.keys();
    // 같은 origin(GitHub Pages)에 다른 앱의 캐시가 있으므로 linm- 접두사만 정리
    await Promise.all(names.map((n) =>
      (n.indexOf('linm-') === 0 && !keep.has(n)) ? caches.delete(n) : null
    ));
    await self.clients.claim();
    // 새 버전이 제어권을 잡으면 이미 열려 있는 화면도 새 파일로 다시 그린다
    // (구버전 index.html에는 새로고침 리스너가 없으므로 워커 쪽에서 처리)
    try {
      const clientList = await self.clients.matchAll({ type: 'window' });
      await Promise.all(clientList.map((c) => {
        try { return c.navigate(c.url).catch(() => null); } catch (_) { return null; }
      }));
    } catch (_) {}
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // 시세 데이터 — Network-First
  if (url.origin === self.location.origin && url.pathname.endsWith('/data.js')) {
    event.respondWith(networkFirstData(req));
    return;
  }

  // 페이지 이동 — 네트워크 우선(항상 최신 index.html), 오프라인이면 저장본
  if (req.mode === 'navigate') {
    event.respondWith(networkFirstPage(req));
    return;
  }

  // 같은 사이트 정적 자원
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req, null, CORE_CACHE));
    return;
  }

  // 외부 자원(폰트 CDN 등) — 런타임 캐시
  event.respondWith(staleWhileRevalidate(req, null, RUNTIME_CACHE));
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

async function networkFirstData(request) {
  const cache = await caches.open(DATA_CACHE);

  // 네트워크 요청은 그대로 진행시키고, 도착하면 캐시도 갱신
  // (GitHub Pages가 Cache-Control max-age=600을 주므로 no-store로 HTTP 캐시를 건너뜀)
  let netReq;
  try { netReq = new Request(request, { cache: 'no-store' }); } catch (_) { netReq = request; }
  const network = fetch(netReq).then(async (res) => {
    if (res && res.ok) {
      try { await cache.put(request, res.clone()); } catch (_) {}
    }
    return res;
  });

  const cached = await cache.match(request);
  if (!cached) {
    try {
      return await network;
    } catch (_) {
      return new Response('/* 오프라인: 저장된 시세 데이터가 없습니다 */',
        { status: 503, headers: { 'Content-Type': 'application/javascript; charset=utf-8' } });
    }
  }

  try {
    return await Promise.race([network, timeout(DATA_TIMEOUT)]);
  } catch (_) {
    return cached; // 네트워크 실패·지연 → 캐시된 시세
  }
}

async function networkFirstPage(request) {
  const cache = await caches.open(CORE_CACHE);
  try {
    const netReq = new Request(request, { cache: 'no-store' });
    const res = await fetch(netReq);
    if (res && res.ok) {
      try { await cache.put('./index.html', res.clone()); } catch (_) {}
    }
    return res;
  } catch (_) {
    const cached = await cache.match('./index.html');
    if (cached) return cached;
    return new Response('오프라인 상태입니다. 연결 후 다시 열어 주세요.',
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

async function staleWhileRevalidate(request, fallbackUrl, cacheName, cacheKey) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const putKey = cacheKey || request;

  let netReq;
  try { netReq = new Request(request, { cache: 'no-store' }); } catch (_) { netReq = request; }
  const network = fetch(netReq).then(async (res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      try { await cache.put(putKey, res.clone()); } catch (_) {}
    }
    return res;
  }).catch(() => null);

  if (cached) return cached;

  const fresh = await network;
  if (fresh) return fresh;

  if (fallbackUrl) {
    const fallback = await cache.match(fallbackUrl);
    if (fallback) return fallback;
  }

  return new Response('오프라인 상태입니다. 연결 후 다시 열어 주세요.',
    { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
