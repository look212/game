// 퀴즈 게임 모음 서비스워커
// 페이지와 문제 JSON을 캐시해 오프라인에서도 텍스트 게임을 할 수 있게 한다.
// YouTube 재생과 외부 이미지는 온라인 전용이다.
// 캐시를 비우려면 CACHE_VERSION을 올린다.
const CACHE_VERSION = 'v2';
const CACHE = `quiz-games-${CACHE_VERSION}`;
const scope = self.registration.scope;
const DATA_FILES = [
  'index.json', 'music.json', 'classic.json', 'movie.json', 'drama.json', 'photo.json',
  'proverb.json', 'idiom.json', 'four-letter-vocab.json', 'animal.json', 'stuff.json',
  'emotion.json', 'appliance.json', 'food.json', 'melody.json',
];
const PRECACHE = [
  scope,
  `${scope}about/`,
  `${scope}privacy/`,
  `${scope}terms/`,
  `${scope}manifest.webmanifest`,
  `${scope}icons/icon-192.png`,
  `${scope}icons/icon-512.png`,
  ...DATA_FILES.map((f) => `${scope}data/${f}`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // 같은 출처 페이지/데이터/정적 파일: 캐시 먼저 보여주고 뒤에서 갱신(stale-while-revalidate)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached || caches.match(scope));
      return cached || network;
    }),
  );
});
