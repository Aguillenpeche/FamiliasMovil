'use strict';
const base = self.registration.scope;
const prefijo = 'familias-react:' + base + ':';
const nombre = prefijo + 'f4976d61e60df129';
const recursos = ["../badge-96.png","../icon-180.png","../icon-192.png","../icon-512.png","../icon-admin-180.png","../icon-admin-192.png","../icon-admin-512.png","../icon-admin-maskable-512.png","../icon-maskable-512.png","./","admin.html","assets/demostracion-B6rfI6rb.js","assets/main-5xSu54M4.css","assets/main-BosT_ztd.js","assets/manrope-B6Sd7_ZV.woff2","assets/pueblo-HNy8NyS8.svg","assets/react-BjOHkwmd.js","index.html","manifest-admin.webmanifest","manifest.webmanifest"];
const pantallas = ["arranque-blanco-1125x2001.png","arranque-blanco-1125x2436.png","arranque-blanco-1136x640.png","arranque-blanco-1170x2532.png","arranque-blanco-1179x2556.png","arranque-blanco-1206x2622.png","arranque-blanco-1242x2208.png","arranque-blanco-1242x2688.png","arranque-blanco-1260x2736.png","arranque-blanco-1284x2778.png","arranque-blanco-1290x2796.png","arranque-blanco-1320x2868.png","arranque-blanco-1334x750.png","arranque-blanco-1488x2266.png","arranque-blanco-1536x2048.png","arranque-blanco-1620x2160.png","arranque-blanco-1624x750.png","arranque-blanco-1640x2360.png","arranque-blanco-1668x2388.png","arranque-blanco-1792x828.png","arranque-blanco-2001x1125.png","arranque-blanco-2048x1536.png","arranque-blanco-2048x2732.png","arranque-blanco-2079x960.png","arranque-blanco-2082x960.png","arranque-blanco-2160x1620.png","arranque-blanco-2208x1242.png","arranque-blanco-2266x1488.png","arranque-blanco-2360x1640.png","arranque-blanco-2388x1668.png","arranque-blanco-2436x1125.png","arranque-blanco-2532x1170.png","arranque-blanco-2556x1179.png","arranque-blanco-2622x1206.png","arranque-blanco-2688x1242.png","arranque-blanco-2732x2048.png","arranque-blanco-2736x1260.png","arranque-blanco-2778x1284.png","arranque-blanco-2796x1290.png","arranque-blanco-2868x1320.png","arranque-blanco-640x1136.png","arranque-blanco-750x1334.png","arranque-blanco-750x1624.png","arranque-blanco-828x1792.png","arranque-blanco-960x2079.png","arranque-blanco-960x2082.png"];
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
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const ks = await caches.keys();
      await Promise.all(
        ks
          .filter((k) => k.startsWith(prefijo) && k !== nombre)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  u.search = '';
  u.hash = '';
  if (!estaticos.has(u.href)) return;
  e.respondWith(
    caches
      .open(nombre)
      .then((c) => c.match(u.href))
      .then((res) => res || fetch(e.request)),
  );
});

// El emisor original puede incluir la ruta antigua en el aviso.
// Se abre exclusivamente la pantalla equivalente de esta instalación.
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
