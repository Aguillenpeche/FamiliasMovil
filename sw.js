'use strict';
const base = self.registration.scope;
const prefijo = 'familias-movil:' + base + ':';
const nombre = prefijo + 'permisos-2-0-0';
const recursos = [
  './',
  'gestos.js',
  'actividades.js',
  'admin.html',
  'agenda.js',
  'almacen.js',
  'avisos.js',
  'badge-96.png',
  'base.css',
  'colegio.js',
  'demostracion.js',
  'directorio.js',
  'familias.js',
  'ir.js',
  'fichas.js',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-admin-180.png',
  'icon-admin-192.png',
  'icon-admin-512.png',
  'icon-admin-maskable-512.png',
  'icon-maskable-512.png',
  'iconos.js',
  'index.html',
  'manifest-admin.webmanifest',
  'manifest.webmanifest',
  'manrope.woff2',
  'movil.css',
  'movil.js',
  'pueblo.svg',
  'qr.js',
  'reparto.js',
  'sesion.js',
  'sincronizacion.js',
  'utilidades.js',
];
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
    ? 'icon-admin-192.png'
    : 'icon-192.png';
  const jobs = [
    self.registration.showNotification(d.title || 'Familias', {
      body: d.body || '',
      icon,
      badge: 'badge-96.png',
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
