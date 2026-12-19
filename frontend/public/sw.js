
const CACHE_NAME = 'cadastro-pessoas-v2';

const ARQUIVOS_CACHE = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ARQUIVOS_CACHE);
    })
  );

  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((nomesCaches) => {
      return Promise.all(
        nomesCaches
          .filter((nome) => nome !== CACHE_NAME)
          .map((nome) => caches.delete(nome))
      );
    })
  );

  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const requisicao = event.request;

  if (requisicao.method !== 'GET') {
    return;
  }

  const url = new URL(requisicao.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    (async () => {
      const respostaCache = await caches.match(requisicao);

      if (respostaCache) {
        return respostaCache;
      }

      try {
        const respostaRede = await fetch(requisicao);

        if (respostaRede.ok && respostaRede.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(requisicao, respostaRede.clone());
        }

        return respostaRede;
      } catch (erro) {
        if (requisicao.mode === 'navigate') {
          const paginaInicial = await caches.match('/');
          if (paginaInicial) {
            return paginaInicial;
          }
        }

        throw erro;
      }
    })()
  );
});
