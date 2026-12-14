import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const base = 'https://ejemplo.invalid/FamiliasMovil/react/';
const archivo = (nombre) => new URL('../dist/' + nombre, import.meta.url);
const leer = (nombre) => readFileSync(archivo(nombre), 'utf8');

test('Familias y Administración se instalan de forma independiente desde la misma carpeta', () => {
  for (const admin of [false, true]) {
    const mode = admin ? 'admin' : 'familias';
    const page = admin ? 'admin.html' : 'index.html';
    const nombre = admin ? 'manifest-admin.webmanifest' : 'manifest.webmanifest';
    const html = leer(page),
      man = JSON.parse(leer(nombre));
    assert.ok(html.includes('data-mode="' + mode + '"'));
    assert.ok(html.includes('./' + nombre));
    assert.match(html, /user-scalable=no/);
    assert.match(html, /form-action 'none'/);
    assert.doesNotMatch(html, /prueba react/i);
    assert.equal(new URL(man.scope, base).href, base);
    assert.equal(new URL(man.start_url, base).href, base + page);
    assert.equal(new URL(man.id, base).href, base + page);
    assert.equal(man.display, 'standalone');
    assert.ok(man.icons.length >= 2);
    for (const { src } of man.icons) {
      assert.equal(src.includes('admin'), admin);
      assert.ok(existsSync(new URL(src, new URL('../', import.meta.url))));
    }
  }
});
test('Las dos entradas muestran la portada antes de React y declaran imágenes a escala de iPhone', () => {
  for (const pagina of ['index.html', 'admin.html']) {
    const html = leer(pagina);
    const principio = html.slice(0, 320);
    assert.match(principio, /name="color-scheme" content="dark"/);
    assert.match(principio, /html\.azul, body\[data-view="carga"\]\s*\{[^}]*background:\s*#13243a/i);
    assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="black-translucent"/);
    assert.match(html, /<style>[\s\S]*#inicio\s*\{[^}]*background:\s*#13243a/i);
    assert.match(
      html,
      /<div id="inicio" role="status"[\s\S]*<svg[\s\S]*Familias[\s\S]*<div id="root">/,
    );
    assert.doesNotMatch(html, /rel="stylesheet"/);
    const imagenes = readdirSync(archivo('inicio'));
    assert.ok(imagenes.includes('393x852@3x.png'));
    assert.ok(imagenes.includes('320x693@3x.png'));
    assert.equal(html.match(/rel="apple-touch-startup-image"/g).length, imagenes.length);
    for (const imagen of imagenes) {
      const [, ancho, alto, escala] = /^(\d+)x(\d+)@(\d)x\.png$/.exec(imagen);
      const horizontal = Number(ancho) > Number(alto);
      assert.ok(imagenes.includes(`${alto}x${ancho}@${escala}x.png`));
      const enlace = html.split('\n').find((l) => l.includes(`href="./inicio/${imagen}"`));
      assert.ok(enlace?.includes('rel="apple-touch-startup-image"'));
      const w = Math.min(ancho, alto), h = Math.max(ancho, alto);
      assert.ok(enlace.includes(`(device-width: ${w}px) and (device-height: ${h}px)`));
      const sentido = horizontal ? 'landscape' : 'portrait';
      assert.ok(enlace.includes(`(-webkit-device-pixel-ratio: ${escala}) and (orientation: ${sentido})`));
      const png = readFileSync(archivo('inicio/' + imagen));
      assert.equal(png.readUInt32BE(16), Number(ancho) * Number(escala));
      assert.equal(png.readUInt32BE(20), Number(alto) * Number(escala));
    }
  }
});

test('El iPhone guarda la imagen que solicita y puede recuperarla sin red', async () => {
  const lecturas = [], almacen = new Map(), eventos = [];
  const self = {
    location: new URL(base + 'sw.js'),
    registration: { scope: base },
    addEventListener(tipo, fn) { if (tipo === 'fetch') eventos.push(fn); },
  };
  const caches = { open: async () => ({
    match: (url) => almacen.get(url)?.clone(),
    put: async (url, res) => almacen.set(url, res),
  }) };
  const fetch = async (peticion) => {
    lecturas.push(peticion.url);
    return new Response('png', { headers: { 'Content-Type': 'image/png' } });
  };
  runInNewContext(leer('sw.js'), { self, URL, Request, caches, fetch });
  function solicitar(ruta) {
    let promesa;
    for (const fn of eventos) fn({
      request: new Request(base + ruta),
      respondWith(p) { assert.equal(promesa, undefined); promesa = p; },
    });
    return promesa;
  }
  const ruta = 'inicio/393x852@3x.png';
  assert.equal(await (await solicitar(ruta)).text(), 'png');
  assert.equal(await (await solicitar(ruta)).text(), 'png');
  assert.equal(solicitar('inicio/otra.png'), undefined);
  assert.equal(solicitar('datos.json'), undefined);
  assert.deepEqual(lecturas, [base + ruta]);
});

test('La portada ofrece el reintento incluso si no llega el primer módulo', () => {
  for (const pagina of ['index.html', 'admin.html']) {
    const html = leer(pagina);
    const portada = html.slice(html.indexOf('<div id="inicio"'), html.indexOf('<div id="root"'));
    assert.match(portada, /<a href="">Reintentar<\/a>/);
    assert.match(html, /#inicio:not\(\.fallo\) a\s*\{[^}]*espera-reintento 0s 10s backwards/);
    assert.match(html, /@keyframes espera-reintento\s*\{\s*from\s*\{\s*visibility: hidden/);
  }
});

test('La tipografía es la Manrope local y se entrega sin dependencias externas', () => {
  const assets = readdirSync(archivo('assets'));
  const woff = assets.find((s) => s.endsWith('.woff2'));
  assert.ok(woff);
  assert.deepEqual(
    readFileSync(archivo('assets/' + woff)),
    readFileSync(new URL('../../manrope.woff2', import.meta.url)),
  );
  const css = assets
    .filter((s) => s.endsWith('.css'))
    .map((s) => leer('assets/' + s))
    .join('');
  assert.ok(css.includes(woff));
  assert.doesNotMatch(css, /url\(["']?https?:/);
  assert.match(css, /prefers-reduced-motion/);
});

test('El servicio de la versión React no toca otras apps ni intercepta los datos del grupo', async () => {
  const eventos = {},
    eliminados = [],
    precarga = [];
  const self = {
    location: new URL(base + 'sw.js'),
    registration: { scope: base },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (event, fn) => (eventos[event] = fn),
  };
  const previa = 'familias-react:' + base + ':anterior';
  const caches = {
    open: async () => ({ addAll: async (lista) => precarga.push(...lista.map((q) => q.url)) }),
    keys: async () => [
      previa,
      'familias-movil:' + base + ':1',
      'familias-react:https://ejemplo.invalid/Otra/:1',
      'oraciones',
      'misal',
    ],
    delete: async (k) => eliminados.push(k),
  };
  const destino = runInNewContext(leer('sw.js') + '\ndestino', { self, URL, Request, caches });
  for (const tipo of ['install', 'activate']) {
    let tarea;
    eventos[tipo]({ waitUntil: (p) => (tarea = p) });
    await tarea;
  }
  assert.deepEqual(eliminados, [previa]);
  for (const pagina of [
    '',
    'index.html',
    'admin.html',
    'manifest.webmanifest',
    'manifest-admin.webmanifest',
    ...readdirSync(archivo('assets')).map((s) => 'assets/' + s),
  ])
    assert.ok(precarga.includes(base + pagina), pagina);
  for (const u of precarga) {
    const icono = u.startsWith(new URL('../', base).href) && /\/(?:icon-|badge-)[\w-]+\.png$/.test(u);
    assert.ok(u.startsWith(base) || icono);
    assert.doesNotMatch(u, /\.json$/);
    const local = icono
      ? new URL('../../' + u.split('/').pop(), import.meta.url)
      : archivo(u.slice(base.length) || 'index.html');
    assert.ok(existsSync(local), u);
  }
  for (const url of [
    'https://api.github.com/repos/grupo',
    base + 'datos.json',
    base + 'acceso.json',
    base + 'suscripciones.json',
    new URL('../', base).href,
  ]) {
    eventos.fetch({ request: new Request(url), respondWith: () => assert.fail(url) });
  }
  assert.equal(destino('/familias-datos/#colegio'), base + 'index.html#colegio');
  assert.equal(destino('/familias-datos/admin.html#familias'), base + 'admin.html#familias');
  assert.equal(destino('https://otro.invalid/#ajustes'), base + 'index.html');
});
