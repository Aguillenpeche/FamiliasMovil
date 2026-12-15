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

const estaticos = new Set(recursos.map((s) => new URL(s, base).href));
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(nombre);
      await c.addAll(
        [...estaticos].map(
          (u) => new Request(u, { cache: 'reload', credentials: 'omit' }),
        ),
      );
      await self.skipWaiting();
    })(),
  ),
);
const versiones = gestionarVersiones(prefijo, nombre, [...estaticos]);
self.addEventListener('activate', (e) => e.waitUntil(versiones.activar()));
self.addEventListener('message', versiones.mensaje);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  u.search = '';
  u.hash = '';
  // Las dos entradas comparten la versión. Los datos del grupo no pasan por esta caché.
  if (!estaticos.has(u.href) && !u.href.startsWith(base + 'assets/')) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open((await versiones.elegida()).nombre);
      return (await cache.match(u.href)) || fetch(e.request);
    })(),
  );
});

// El navegador puede activar un servicio nuevo en cuanto se cierran las ventanas.
// La versión que se abre se elige aparte, también tras cerrar la app o reiniciar iOS.
function gestionarVersiones(prefijo, nombre, archivos, lector = '') {
  const publicada = { nombre, archivos, lector };
  const registro = prefijo + 'seleccion';
  const clave = self.registration.scope + '__version-local__';
  let seleccion;

  async function guardar(version) {
    const cache = await caches.open(registro);
    await cache.put(clave, new Response(JSON.stringify(version)));
    seleccion = Promise.resolve(version);
    return version;
  }

  async function leer() {
    const cache = await caches.open(registro);
    const guardada = await cache.match(clave);
    if (guardada) {
      const datos = await guardada.json().catch(() => null);
      if (datos?.nombre?.startsWith(prefijo) && Array.isArray(datos.archivos) &&
          (await caches.keys()).includes(datos.nombre)) return datos;
    }
    // Primer uso o almacenamiento eliminado por el dispositivo.
    return guardar(publicada);
  }

  function elegida() {
    if (!seleccion) seleccion = leer().catch((error) => {
      seleccion = null;
      throw error;
    });
    return seleccion;
  }

  async function activar() {
    const anterior = await elegida();
    const conservar = [registro, nombre, lector, anterior.nombre, anterior.lector];
    const obsoletas = (await caches.keys()).filter((k) => k.startsWith(prefijo) && !conservar.includes(k));
    await Promise.all(obsoletas.map((k) => caches.delete(k)));
    await self.clients.claim();
  }

  async function completa(version) {
    const cache = await caches.open(version.nombre);
    const disponibles = new Set((await cache.keys()).map((r) => r.url));
    return version.archivos.every((url) => disponibles.has(url));
  }

  async function responder(datos) {
    const actual = await elegida();
    if (datos.tipo === 'instalar-version') {
      // Una confirmación pendiente no autoriza otra publicación posterior.
      if (datos.version !== nombre || !(await completa(publicada))) return { ok: false };
      await guardar(publicada);
      return { ok: true };
    }
    if (actual.nombre !== nombre && await completa(publicada)) return { version: nombre };
    return {};
  }

  function mensaje(e) {
    if (!['consultar-version', 'instalar-version'].includes(e.data?.tipo) || !e.ports[0]) return false;
    e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then((datos) => e.ports[0].postMessage(datos)));
    return true;
  }
  return { activar, elegida, completa, mensaje };
}
