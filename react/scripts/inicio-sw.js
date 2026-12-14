// Las imágenes de arranque son opcionales. Un fallo en una de ellas no debe
// impedir la instalación del resto de la aplicación.
const portadas = new Set(pantallas.map((ruta) => new URL(ruta, base).href));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  const ruta = e.request.url.split(/[?#]/)[0].slice(base.length);
  const vieja = /^inicio\/(\d+)x(\d+)@([23])x\.png$/.exec(ruta);
  const nombreActual = vieja
    ? `arranque-blanco-${vieja[1] * vieja[3]}x${vieja[2] * vieja[3]}.png`
    : ruta.replace(/^arranque-(?=\d)/, 'arranque-blanco-');
  const url = base + nombreActual;
  if (!portadas.has(url)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(nombre);
      // Primero la red: iOS guarda la imagen al añadir la app y una copia antigua
      // de la caché la dejaba en blanco. Sin conexión se usa la guardada.
      try {
        const respuesta = await fetch(new Request(url, { cache: 'no-cache', credentials: 'omit' }));
        if (respuesta.ok && respuesta.headers.get('content-type')?.startsWith('image/png')) {
          await cache.put(url, respuesta.clone()).catch(() => {});
          return respuesta;
        }
      } catch {}
      const local = await cache.match(url);
      return local || fetch(new Request(url, { cache: 'reload', credentials: 'omit' }));
    })(),
  );
});

// Las páginas también se piden primero a la red (hasta 3,5 s): así quien añade
// la app a la pantalla de inicio recibe siempre la versión publicada.
const paginas = new Set(['./', 'index.html', 'admin.html'].map((ruta) => new URL(ruta, base).href));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  u.search = '';
  u.hash = '';
  if (!paginas.has(u.href)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(nombre);
      try {
        const red = await Promise.race([
          fetch(new Request(u.href, { cache: 'no-cache', credentials: 'omit' })),
          new Promise((_, fallo) => setTimeout(() => fallo(Error('lenta')), 3500)),
        ]);
        if (red.ok) {
          await cache.put(u.href, red.clone()).catch(() => {});
          return red;
        }
      } catch {}
      return (await cache.match(u.href)) || fetch(e.request);
    })(),
  );
});
