// Ejecutar con node --test pruebas.mjs. Todas las peticiones están simuladas.
import { configurarGestos } from './gestos.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { actualizar } from './sincronizacion.js';
import { repartoCole } from './reparto.js';
import { ymd, parseLocal } from './utilidades.js';

const root = 'https://example.invalid/FamiliasMovil/';
globalThis.document = { documentElement: { dataset: { mode: 'familias' } } };
globalThis.location = new URL(root);
const locales = new Map();
globalThis.localStorage = {
  getItem: (k) => locales.get(k) ?? null,
  setItem: (k, v) => locales.set(k, v),
  removeItem: (k) => locales.delete(k),
};
globalThis.fetch = async () => {
  throw new Error('Las pruebas no pueden salir a internet');
};
const grupo = await import('./almacen.js');
const { crearFichas } = await import('./fichas.js');
const permiso = 'prueba-local-' + randomBytes(12).toString('hex');
const fichero = (n) => readFileSync(new URL(n, import.meta.url), 'utf8');

function sobre(texto, secreto, sal = randomBytes(16), rondas = 150000) {
  const iv = randomBytes(12);
  const llave = pbkdf2Sync(secreto, sal, rondas, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', llave, iv);
  const c = Buffer.concat([
    cipher.update(texto, 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString('base64');
  return { s: sal.toString('base64'), i: iv.toString('base64'), c };
}
test('El formato anterior permite abrir cada acceso únicamente con la clave correcta', async () => {
  const acc = {
    familias: sobre(permiso, 'GRUPOTEST'),
    admin: sobre(permiso, 'ADMINSIM'),
  };
  assert.equal(await grupo.descifra(acc.familias, ' grupo-test '), permiso);
  assert.equal(await grupo.descifra(acc.admin, 'admin sim'), permiso);
  await assert.rejects(grupo.descifra(acc.admin, 'grupo-test'));
  await assert.rejects(grupo.descifra(acc.familias, 'admin sim'));
});
test('Las fichas cifradas conservan el formato, incluidos acentos y eñes', async () => {
  const { cifraFicha, descifraFicha } = crearFichas({ S: { token: permiso } });
  const original = { m: [{ n: 'Ficción Ñ', id: 'm1' }] };
  const antigua = sobre(
    JSON.stringify(original),
    'fichas:' + permiso,
    Buffer.from('familias-fichas-v1'),
    120000,
  );
  assert.deepEqual(await descifraFicha(antigua), original);
  const nueva = await cifraFicha(original);
  assert.deepEqual(await descifraFicha(nueva), original);
  await assert.rejects(descifraFicha(nueva, 'otro'));
});
test('La aplicación consulta el grupo de siempre y solo pide la clave en el teléfono', async (t) => {
  const llamadas = [];
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    llamadas.push({ url, opciones });
    return new Response(
      JSON.stringify({
        sha: 's1',
        content: Buffer.from('{}').toString('base64'),
      }),
      { status: 200 },
    );
  });
  await grupo.ST.leer('acceso.json');
  await grupo.ST.leer('datos.json', permiso);
  assert.equal(llamadas.length, 2);
  for (const [i, tipo] of ['acceso', 'datos'].entries()) {
    const { url, opciones } = llamadas[i];
    assert.equal(
      url,
      'https://api.github.com/repos/Aguillenpeche/familias-datos/contents/' +
        tipo +
        '.json',
    );
    assert.equal(opciones.method, 'GET');
    assert.equal(opciones.cache, 'no-store');
    assert.equal(
      opciones.headers.Authorization,
      i ? 'Bearer ' + permiso : undefined,
    );
  }
  await assert.rejects(grupo.ST.leer('datos.json'));
  await assert.rejects(grupo.ST.escribir('acceso.json', '{}', '1', permiso));
  await assert.rejects(grupo.ST.escribir('../ajeno', '{}', '1', permiso));
  assert.equal(llamadas.length, 2);
});
test('Administración y las familias tienen sesiones independientes y una sola demostración local aislada', async (t) => {
  const interceptar = t.mock.method(globalThis, 'fetch', () => {
    throw Error('No se esperaba ninguna conexión');
  });
  document.documentElement.dataset.mode = 'admin';
  const admin = await import('./almacen.js?admin');
  location.search = '?demo';
  const demoAdmin = await import('./almacen.js?demoAdmin');
  document.documentElement.dataset.mode = 'familias';
  const demoFamilias = await import('./almacen.js?demoFamilias');
  location.search = '';
  assert.equal(grupo.REPO, admin.REPO);
  assert.equal(
    new Set([grupo.P, admin.P, demoAdmin.P, demoFamilias.P]).size,
    4,
  );
  await demoAdmin.ST.escribir('datos.json', '{"grupo":"Pruebas"}');
  assert.equal(
    (await demoFamilias.ST.leer('datos.json')).txt,
    '{"grupo":"Pruebas"}',
  );
  await assert.rejects(demoAdmin.gh('/contents/copias', {}, permiso));
  assert.equal(interceptar.mock.callCount(), 0);
});
test('Un conflicto de escritura conserva las dos aportaciones sin repetirlas', async () => {
  let peticiones = 0;
  const remoto = { familias: [], tablon: [], campoDesconocido: 317 };
  const api = {
    async leer() {
      return { txt: JSON.stringify(remoto), sha: String(peticiones) };
    },
    async escribir(n, txt, sha) {
      assert.equal(n, 'datos.json');
      assert.equal(sha, String(peticiones));
      if (++peticiones === 1) {
        remoto.tablon.push('De otra familia');
        return { choque: true };
      }
      Object.assign(remoto, JSON.parse(txt));
      return { sha: 'siguiente' };
    },
  };
  const r = await actualizar(
    api,
    null,
    (d) => d.tablon.push('Mi aviso'),
    () => {},
  );
  assert.equal(r.sha, 'siguiente');
  assert.equal(peticiones, 2);
  assert.deepEqual(remoto.tablon, ['De otra familia', 'Mi aviso']);
  assert.equal(remoto.campoDesconocido, 317);
});
test('Si no hay datos o no se reconocen no se configura ni sobrescribe el grupo', async () => {
  let escrituras = 0;
  for (const respuesta of [
    { no: true },
    { txt: '{}', sha: '1' },
    { txt: '{', sha: '2' },
  ]) {
    await assert.rejects(
      actualizar(
        {
          leer: async () => respuesta,
          escribir: async () => {
            escrituras++;
          },
        },
        null,
        () => {},
        () => {},
      ),
    );
  }
  assert.equal(escrituras, 0);
});
test('El colegio conserva el coche familiar aunque otros tengan plazas libres', () => {
  const hijos = ['a.1', 'b.1', 'b.2', 'c.1'].map((k) => ({ k, f: k[0] }));
  const c = { cond: { '1l': ['a', 'c'] }, plz: { a: 1, c: 3 } };
  const rep = () => repartoCole(c, hijos, ['a','b','c'], '2026-12-14', 'l', 1);
  assert.deepEqual(rep().car, { a: ['a.1'], b: ['b.1', 'b.2'], c: ['c.1'] });
  assert.equal(rep().libres.c, 2);
  c.exc = { '2026-12-14l': { no: ['c'] } };
  c.nova = { '2026-12-14l': ['b.1'] };
  assert.equal(rep().libres.c, 0);
  assert.deepEqual(rep().fuera, ['b.1']);
  assert.deepEqual(rep().car, { a: ['a.1'], b: ['b.2'], c: ['c.1'] });
});
test('Los días del calendario son locales, incluso con el cambio de hora', () => {
  for (const fecha of ['2026-03-29', '2026-10-25', '2028-02-29'])
    assert.equal(ymd(parseLocal(fecha + 'T00:05')), fecha);
});
test('Dos iconos independientes y ninguna copia del grupo en la web', () => {
  for (const suffix of ['', '-admin']) {
    const m = JSON.parse(fichero('manifest' + suffix + '.webmanifest'));
    assert.equal(m.start_url, suffix ? './admin.html' : './index.html');
    assert.equal(m.id, m.start_url);
    assert.equal(m.display, 'standalone');
    assert.equal(m.scope, './');
    for (const i of m.icons) assert.ok(fichero(i.src).length);
  }
  for (const p of ['datos.json', 'acceso.json', 'suscripciones.json', 'copias'])
    assert.equal(existsSync(new URL(p, import.meta.url)), false);
});
test('El trabajador sin conexión solo toca su propia caché y los avisos abren esta versión', async () => {
  const eventos = {},
    borradas = [],
    recursos = [];
  const self = {
    location: new URL(root + 'sw.js'),
    registration: { scope: root },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (n, fn) => (eventos[n] = fn),
  };
  const caches = {
    open: async () => ({ addAll: async (lista) => recursos.push(...lista) }),
    keys: async () => [
      'misal',
      'familias-movil:' + root + ':antigua',
      'oraciones',
      'familias-movil:https://example.invalid/Otra/:1',
    ],
    delete: async (k) => borradas.push(k),
  };
  const destino = runInNewContext(fichero('sw.js') + '\ndestino', {
    self,
    URL,
    Request,
    caches,
  });
  const ejecutar = (nombre) => {
    let fin;
    eventos[nombre]({ waitUntil: (p) => (fin = p) });
    return fin;
  };
  await ejecutar('install');
  await ejecutar('activate');
  assert.deepEqual(borradas, ['familias-movil:' + root + ':antigua']);
  const urls = recursos.map((r) => r.url);
  for (const ruta of [
    'index.html',
    'admin.html',
    'movil.js',
    'gestos.js',
    'familias.js',
    'pueblo.svg',
    'manrope.woff2',
  ])
    assert.ok(urls.includes(root + ruta));
  for (const u of urls) {
    assert.ok(u.startsWith(root));
    assert.doesNotMatch(u, /\.json$/);
    assert.ok(
      existsSync(
        new URL(u.slice(root.length) || 'index.html', import.meta.url),
      ),
    );
  }
  assert.equal(
    destino('/familias-datos/#colegio'),
    root + 'index.html#colegio',
  );
  assert.equal(
    destino('https://otro.invalid/admin.html#familias'),
    root + 'admin.html#familias',
  );
  for (const url of [
    'https://api.github.com/repos/otro',
    root + 'datos.json',
    root + 'acceso.json',
  ]) {
    eventos.fetch({
      request: new Request(url),
      respondWith: () => assert.fail('La API no se puede cachear'),
    });
  }
});

test('El gesto de pinza no amplía la página y el desplazamiento con un dedo sigue libre', () => {
  const eventos = new EventTarget();
  configurarGestos(eventos);
  function permitido(tipo, dedos, cancelable = true) {
    const evento = new Event(tipo, { cancelable });
    if (dedos !== undefined) evento.touches = Array(dedos).fill({});
    return eventos.dispatchEvent(evento);
  }
  for (const tipo of ['touchstart', 'touchmove']) {
    assert.equal(permitido(tipo, 1), true);
    assert.equal(permitido(tipo, 2), false);
    assert.equal(permitido(tipo, 3), false);
    assert.equal(permitido(tipo, 1), true);
    assert.equal(permitido(tipo, 2, false), true);
  }
  for (const tipo of ['gesturestart', 'gesturechange'])
    assert.equal(permitido(tipo), false);
  for (const tipo of [
    'touchend', 'touchcancel', 'click', 'pointermove', 'wheel', 'keydown',
  ]) assert.equal(permitido(tipo), true);
});

test('El texto de lectura no se selecciona y los campos de escritura se pueden editar', () => {
  function sePuedeSeleccionar(tagName, nodoTexto = false) {
    const elemento = new EventTarget();
    elemento.tagName = tagName;
    if (nodoTexto) {
      elemento.nodeType = 3;
      elemento.parentElement = { tagName };
    }
    configurarGestos(elemento);
    return elemento.dispatchEvent(new Event('selectstart', { cancelable: true }));
  }
  for (const etiqueta of ['P', 'SPAN', 'A', 'BUTTON', 'H1', 'LABEL']) {
    assert.equal(sePuedeSeleccionar(etiqueta), false);
    assert.equal(sePuedeSeleccionar(etiqueta, true), false);
  }
  assert.equal(sePuedeSeleccionar('INPUT'), true);
  assert.equal(sePuedeSeleccionar('TEXTAREA', true), true);
});
