// Las imágenes de arranque son opcionales. Un fallo en una de ellas no debe
// impedir la instalación del resto de la aplicación.
const portadas = new Set(pantallas.map((ruta) => new URL(ruta, base).href));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !portadas.has(e.request.url)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(nombre);
      const local = await cache.match(e.request.url);
      if (local) return local;
      const respuesta = await fetch(e.request);
      if (respuesta.ok && respuesta.headers.get('content-type')?.startsWith('image/png')) {
        await cache.put(e.request.url, respuesta.clone()).catch(() => {});
      }
      return respuesta;
    })(),
  );
});
