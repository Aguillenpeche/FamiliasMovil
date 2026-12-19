import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { temas, temaEfectivo, temaInicial } from '../app/temas.js';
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
    assert.equal(man.theme_color, '#ffffff');
    assert.equal(man.background_color, '#ffffff');
    assert.ok(man.icons.length >= 2);
    // Cada aplicación conserva su icono de instalación sin conexión.
    const icono = html.match(/<link rel="icon" href="([^"]+)"/)[1];
    const recursos = JSON.parse(leer('sw.js').match(/const recursos = (\[.*\]);/)[1]);
    assert.ok(recursos.includes(icono.replace(/^\.\//, '')));
    assert.equal(icono.includes('admin'), admin);
    for (const { src } of man.icons) {
      assert.equal(src.includes('admin'), admin);
      assert.ok(existsSync(new URL(src, new URL('../', import.meta.url))));
    }
  }
});

test('Blanco sustituye a Azul y se mantienen las preferencias Claro y Noche', () => {
  assert.deepEqual(temas.map((t) => t.nombre), ['Auto', 'Blanco', 'Claro', 'Noche']);
  for (const id of [null, 'azul', 'blanco', 'desconocido']) {
    assert.equal(temaInicial(id).id, 'blanco');
    assert.equal(temaInicial(id).color, '#ffffff');
  }
  assert.equal(temaInicial('claro').color, '#faf6ef');
  assert.equal(temaInicial('noche').color, '#0e151f');
});

test('Auto sigue al dispositivo y las tres elecciones manuales permanecen fijas', () => {
  const auto = temaInicial('auto');
  for (const oscuro of [false, true, false]) {
    assert.equal(temaEfectivo(auto, oscuro), temaInicial(oscuro ? 'noche' : 'blanco'));
    assert.equal(auto.id, 'auto');
    for (const id of ['blanco', 'claro', 'noche']) {
      assert.equal(temaEfectivo(temaInicial(id), oscuro), temaInicial(id));
    }
  }
});

test('La imagen de las dos portadas forma parte de la versión instalada', () => {
  const recursos = JSON.parse(leer('sw.js').match(/const recursos = (\[.*\]);/)[1]);
  const imagenes = recursos.filter((ruta) => /^assets\/portadas-[\w-]+\.webp$/.test(ruta));
  assert.equal(imagenes.length, 1);
  assert.ok(existsSync(archivo(imagenes[0])));
  const css = leer(recursos.find((ruta) => ruta.endsWith('.css')));
  assert.ok(css.includes(imagenes[0].split('/').pop()));
});

test('Tras el arranque se abre la app directamente, sin otra pantalla con el logotipo', () => {
  for (const pagina of ['index.html', 'admin.html']) {
    const html = leer(pagina);
    const principio = html.slice(0, 320);
    assert.match(principio, /class="blanco"/);
    assert.match(principio, /name="color-scheme" content="light"/);
    assert.match(principio, /name="theme-color" content="#ffffff"/);
    assert.match(principio, /html\.blanco, body\[data-view="carga"\]\s*\{[^}]*background:\s*#ffffff/i);
    assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="default"/);
    assert.match(html, /<script type="module"[^>]+src="\.\/assets\/main-[\w-]+\.js"/);
    assert.match(html, /rel="stylesheet"/);
    // Después de la pantalla de arranque no hay una segunda pantalla con el logotipo.
    assert.doesNotMatch(html, /id="marca-inicial"/);
    assert.doesNotMatch(html, /background-image:|id="inicio"|<script>/);
    const reintento = '<div id="root"><a id="reintentar" href="">Reintentar</a></div>';
    assert.ok(html.includes(reintento));
    assert.match(html, /#reintentar:not\(\.fallo\)\s*\{[^}]*mostrar-reintento 0s 10s backwards !important/);
    assert.match(html, /@keyframes mostrar-reintento\s*\{\s*from\s*\{\s*visibility: hidden/);
  }
});

test('El color de la barra persiste al cambiar de página sin desplazar el menú', () => {
  for (const pagina of ['index.html', 'admin.html']) {
    const html = leer(pagina);
    assert.match(html, /<div id="color-estado" aria-hidden="true"><\/div>\s*<div id="root">/);
    const regla = html.match(/#color-estado\s*\{([^}]+)\}/)?.[1] ?? '';
    assert.match(regla, /position:\s*fixed/);
    assert.match(regla, /pointer-events:\s*none/);
    assert.match(regla, /background-clip:\s*text/);
    assert.doesNotMatch(html, /--(?:top|alto)\s*:/);
  }
});

test('Cada tamaño de iPhone y iPad tiene una única imagen estática por orientación', () => {
  const archivos = readdirSync(archivo('')).filter((f) => f.startsWith('arranque-blanco-')).sort();
  for (const pagina of ['index.html', 'admin.html']) {
    const html = leer(pagina);
    const head = html.slice(0, html.indexOf('<script'));
    const enlaces = [...head.matchAll(/<link rel="apple-touch-startup-image" media="([^"]+)" href="([^"]+)">/g)];
    assert.deepEqual(enlaces.map((m) => m[2]).sort(), archivos);
    const medidas = new Map(enlaces.map(([, media, png]) => [media, png]));
    assert.equal(medidas.size, archivos.length);
    assert.equal(
      medidas.get('screen and (device-width:393px) and (device-height:852px) and (-webkit-device-pixel-ratio:3) and (orientation:portrait)'),
      'arranque-blanco-1179x2556.png',
    );
    for (const requerido of ['960x2079', '750x1334', '828x1792', '1242x2688', '2048x2732'])
      assert.ok(archivos.includes('arranque-blanco-' + requerido + '.png'));
    for (const [media, nombre] of medidas) {
      const match = /^screen and \(device-width:(\d+)px\) and \(device-height:(\d+)px\) and \(-webkit-device-pixel-ratio:(\d)\) and \(orientation:(portrait|landscape)\)$/.exec(media);
      assert.ok(match, media);
      const [, ancho, alto, escala, orientacion] = match;
      const vertical = orientacion === 'portrait';
      const w = Number(vertical ? ancho : alto) * Number(escala);
      const h = Number(vertical ? alto : ancho) * Number(escala);
      assert.equal(nombre, `arranque-blanco-${w}x${h}.png`);
      const opuesta = media.replace(orientacion, vertical ? 'landscape' : 'portrait');
      assert.equal(medidas.get(opuesta), `arranque-blanco-${h}x${w}.png`);
      const png = readFileSync(archivo(nombre));
      assert.deepEqual(readFileSync(archivo(`arranque-${w}x${h}.png`)), png);
      assert.deepEqual(readFileSync(archivo(`inicio/${w / escala}x${h / escala}@${escala}x.png`)), png);
      assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
      assert.equal(png.readUInt32BE(16), w);
      assert.equal(png.readUInt32BE(20), h);
    }
  }
});

test('El iPhone recibe la imagen publicada y puede recuperarla sin red', async () => {
  const lecturas = [], almacen = new Map(), eventos = [];
  let sinRed = false;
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
    if (sinRed) throw TypeError('Sin conexión');
    lecturas.push(peticion.url);
    return new Response('png', { headers: { 'Content-Type': 'image/png' } });
  };
  runInNewContext(leer('sw.js'), { self, URL, Request, caches, fetch, setTimeout });
  function solicitar(ruta) {
    let promesa;
    for (const fn of eventos) fn({
      request: new Request(base + ruta),
      respondWith(p) { assert.equal(promesa, undefined); promesa = p; },
    });
    return promesa;
  }
  const ruta = 'arranque-blanco-1179x2556.png';
  assert.equal(await (await solicitar(ruta)).text(), 'png');
  assert.equal(await (await solicitar(ruta)).text(), 'png');
  assert.equal(solicitar('arranque-blanco-1x1.png'), undefined);
  assert.equal(await (await solicitar('arranque-1179x2556.png')).text(), 'png');
  assert.equal(await (await solicitar('inicio/393x852@3x.png')).text(), 'png');
  assert.equal(solicitar('datos.json'), undefined);
  // Con red siempre se pide la imagen publicada (las rutas antiguas llevan a la actual).
  assert.deepEqual(lecturas, Array(4).fill(base + ruta));
  sinRed = true;
  assert.equal(await (await solicitar('inicio/393x852@3x.png')).text(), 'png');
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
    open: async () => ({
      addAll: async (lista) => precarga.push(...lista.map((q) => q.url)),
      match: () => undefined,
      put: (url) => assert.equal(url, base + '__version-local__'),
    }),
    keys: async () => [
      previa,
      'familias-movil:' + base + ':1',
      'familias-react:https://ejemplo.invalid/Otra/:1',
      'oraciones',
      'misal',
    ],
    delete: async (k) => eliminados.push(k),
  };
  const destino = runInNewContext(leer('sw.js') + '\ndestino', { self, URL, Request, Response, caches });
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
    assert.doesNotMatch(u, /\.json$|arranque-/);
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
