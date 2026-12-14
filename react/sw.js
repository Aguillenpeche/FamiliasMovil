'use strict';
const base = self.registration.scope;
const prefijo = 'familias-react:' + base + ':';
const nombre = prefijo + '36558bea3e66c165';
const recursos = ["../badge-96.png","../icon-180.png","../icon-192.png","../icon-512.png","../icon-admin-180.png","../icon-admin-192.png","../icon-admin-512.png","../icon-admin-maskable-512.png","../icon-maskable-512.png","./","admin.html","assets/abrir-4Hd64bm5.js","assets/demostracion-BaHsHJTe.js","assets/main-BBac3X-m.js","assets/main-CwkaHvd-.css","assets/manrope-B6Sd7_ZV.woff2","assets/pueblo-HNy8NyS8.svg","assets/react-BjOHkwmd.js","index.html","manifest-admin.webmanifest","manifest.webmanifest"];
const pantallas = ["inicio/320x568@2x.png","inicio/320x693@3x.png","inicio/320x694@3x.png","inicio/375x667@2x.png","inicio/375x667@3x.png","inicio/375x812@2x.png","inicio/375x812@3x.png","inicio/390x844@3x.png","inicio/393x852@3x.png","inicio/402x874@3x.png","inicio/414x736@3x.png","inicio/414x896@2x.png","inicio/414x896@3x.png","inicio/420x912@3x.png","inicio/428x926@3x.png","inicio/430x932@3x.png","inicio/440x956@3x.png","inicio/568x320@2x.png","inicio/667x375@2x.png","inicio/667x375@3x.png","inicio/693x320@3x.png","inicio/694x320@3x.png","inicio/736x414@3x.png","inicio/812x375@2x.png","inicio/812x375@3x.png","inicio/844x390@3x.png","inicio/852x393@3x.png","inicio/874x402@3x.png","inicio/896x414@2x.png","inicio/896x414@3x.png","inicio/912x420@3x.png","inicio/926x428@3x.png","inicio/932x430@3x.png","inicio/956x440@3x.png"];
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
