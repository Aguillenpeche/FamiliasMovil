// Las imágenes de arranque son opcionales. Un fallo en una de ellas no debe
// impedir la instalación del resto de la aplicación.
const portadas = new Set(pantallas.map((ruta) => new URL(ruta, base).href));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  const ruta = e.request.url.slice(base.length);
  const vieja = /^inicio\/(\d+)x(\d+)@([23])x\.png$/.exec(ruta);
  const nombreActual = vieja
    ? `arranque-blanco-${vieja[1] * vieja[3]}x${vieja[2] * vieja[3]}.png`
    : ruta.replace(/^arranque-(?=\d)/, 'arranque-blanco-');
  const url = base + nombreActual;
  if (!portadas.has(url)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(nombre);
      const local = await cache.match(url);
      if (local) return local;
      const respuesta = await fetch(new Request(url, { cache: 'reload', credentials: 'omit' }));
      if (respuesta.ok && respuesta.headers.get('content-type')?.startsWith('image/png')) {
        await cache.put(url, respuesta.clone()).catch(() => {});
      }
      return respuesta;
    })(),
  );
});
