// Guarda la página para abrirla sin internet. Nunca guarda respuestas del servidor de datos.
const CACHE = 'asistencia-v1';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(guardarPagina());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(responder(request));
});

/** La primera visita carga antes de que exista este archivo, así que aquí se guarda lo que ya se descargó. */
async function guardarPagina() {
  const cache = await caches.open(CACHE);
  const pagina = await fetch('./');
  const html = await pagina.clone().text();
  await cache.put('./', pagina);
  await cache.addAll(html.match(/\.\/assets\/[^"]+/g) ?? []);
}

async function responder(request) {
  const cache = await caches.open(CACHE);
  // Los archivos con huella en el nombre no cambian; la página se busca primero en la red.
  if (request.url.includes('/assets/')) {
    const guardado = await cache.match(request);
    if (guardado) return guardado;
  }
  try {
    const respuesta = await fetch(request);
    if (respuesta.ok) cache.put(request, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardado = await cache.match(request);
    if (guardado) return guardado;
    throw error;
  }
}
