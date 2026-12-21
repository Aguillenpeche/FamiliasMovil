'use strict';
const base = self.registration.scope;
const prefijo = 'familias-react:' + base + ':';
const nombre = prefijo + '93bff875c507e1e7';
const recursos = ["../badge-96.png","../icon-180.png","../icon-192.png","../icon-512.png","../icon-admin-180.png","../icon-admin-192.png","../icon-admin-512.png","../icon-admin-casas-180.png","../icon-admin-casas-192.png","../icon-admin-casas-512.png","../icon-admin-casas-maskable-512.png","../icon-admin-maskable-512.png","../icon-admin-terracota-180.png","../icon-admin-terracota-192.png","../icon-admin-terracota-512.png","../icon-admin-terracota-maskable-512.png","../icon-maskable-512.png","./","admin.html","apertura.js","assets/main-Ci-3ZloA.css","assets/main-DtMRMkTx.js","assets/manrope-B6Sd7_ZV.woff2","assets/portadas-CsyAq2p4.webp","assets/pueblo-HNy8NyS8.svg","assets/react-B-wIgamo.js","index.html","manifest-admin.webmanifest","manifest.webmanifest","terracota-192.png"];
const pantallas = ["arranque-blanco-1125x2001.png","arranque-blanco-1125x2436.png","arranque-blanco-1136x640.png","arranque-blanco-1170x2532.png","arranque-blanco-1179x2556.png","arranque-blanco-1206x2622.png","arranque-blanco-1242x2208.png","arranque-blanco-1242x2688.png","arranque-blanco-1260x2736.png","arranque-blanco-1284x2778.png","arranque-blanco-1290x2796.png","arranque-blanco-1320x2868.png","arranque-blanco-1334x750.png","arranque-blanco-1488x2266.png","arranque-blanco-1536x2048.png","arranque-blanco-1620x2160.png","arranque-blanco-1624x750.png","arranque-blanco-1640x2360.png","arranque-blanco-1668x2388.png","arranque-blanco-1792x828.png","arranque-blanco-2001x1125.png","arranque-blanco-2048x1536.png","arranque-blanco-2048x2732.png","arranque-blanco-2079x960.png","arranque-blanco-2082x960.png","arranque-blanco-2160x1620.png","arranque-blanco-2208x1242.png","arranque-blanco-2266x1488.png","arranque-blanco-2360x1640.png","arranque-blanco-2388x1668.png","arranque-blanco-2436x1125.png","arranque-blanco-2532x1170.png","arranque-blanco-2556x1179.png","arranque-blanco-2622x1206.png","arranque-blanco-2688x1242.png","arranque-blanco-2732x2048.png","arranque-blanco-2736x1260.png","arranque-blanco-2778x1284.png","arranque-blanco-2796x1290.png","arranque-blanco-2868x1320.png","arranque-blanco-640x1136.png","arranque-blanco-750x1334.png","arranque-blanco-750x1624.png","arranque-blanco-828x1792.png","arranque-blanco-960x2079.png","arranque-blanco-960x2082.png"];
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

function destino(ruta) {
  let url;
  try {
    url = new URL(ruta || './', base);
  } catch {
    return base;
  }
  const admin = url.pathname.endsWith('/admin.html');
  const dest = new URL(admin ? 'admin.html' : 'index.html', base);
  const vistas = admin
    ? ['tablon', 'familias', 'moderar', 'ajustes']
    : [
        'tablon',
        'colegio',
        'agenda',
        'turnos',
        'oracion',
        'charlas',
        'planes',
        'familia',
      ];
  if (vistas.includes(url.hash.slice(1))) dest.hash = url.hash;
  return dest.href;
}
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data?.json() || {};
  } catch {
    d = { body: e.data?.text() || '' };
  }
  const url = destino(d.url);
  const icon = url.includes('/admin.html')
    ? '../icon-admin-192.png'
    : '../icon-192.png';
  const jobs = [
    self.registration.showNotification(d.title || 'Familias', {
      body: d.body || '',
      icon,
      badge: '../badge-96.png',
      tag: d.tag || 'familias',
      data: { url },
    }),
  ];
  if (self.navigator?.setAppBadge)
    jobs.push(self.navigator.setAppBadge(d.n || 1).catch(() => {}));
  e.waitUntil(Promise.all(jobs));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = destino(e.notification.data?.url);
  e.waitUntil(
    (async () => {
      const clientes = await self.clients.matchAll({ type: 'window' });
      for (const c of clientes) {
        const u = new URL(c.url);
        if (
          !c.url.startsWith(base) ||
          u.searchParams.has('demo') ||
          destino(u.href).split('#')[0] !== url.split('#')[0]
        )
          continue;
        if (c.focus) {
          await c.focus();
          c.postMessage({ type: 'abrir', url });
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
