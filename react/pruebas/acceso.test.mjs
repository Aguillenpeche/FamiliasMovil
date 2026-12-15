import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
globalThis.location = new URL('https://example.invalid/FamiliasMovil/react/');
globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
const almacen = await import('../../almacen.js');
const acceso = await import('../app/acceso.js');
test('Las dos entradas se conectan al servidor sin acceso directo al repositorio', async () => {
  for (const nombre of ['index', 'admin']) {
    const html = readFileSync(new URL('../dist/' + nombre + '.html', import.meta.url), 'utf8');
    assert.match(html, /data-individual="1"/);
    assert.doesNotMatch(html, /api\.github\.com/);
  }
  assert.equal(almacen.INDIVIDUAL, true);
  await assert.rejects(almacen.gh('/contents/acceso.json'));
  assert.throws(() => acceso.servidor.leer('suscripciones.json'));
  assert.throws(() => acceso.servidor.escribir('acceso.json', '{}', '1'));
  assert.equal(acceso.recordar('anterior', Math.ceil(Date.now() / 1000) + 3600), false);
});
test('El móvil guarda la caducidad y reacciona al cierre de acceso', async (t) => {
  let invalidada = false;
  const sesion = randomBytes(32).toString('hex');
  const fin = Math.floor(Date.now() / 1000) + 60;
  acceso.prepararAcceso('movil', () => {
    invalidada = true;
  });
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    const p = JSON.parse(op.body);
    assert.equal(op.credentials, 'omit');
    assert.equal(op.cache, 'no-store');
    assert.equal(p.admin, false);
    if (p.accion === 'entrar') return Response.json({ sesion, familia: 'ejemplo', fin });
    assert.equal(op.headers['X-Sesion'], sesion);
    return Response.json({ error: 'Caducada' }, { status: 401 });
  });
  const r = await acceso.autenticar('muestra');
  assert.equal(r.familia, 'ejemplo');
  assert.deepEqual(acceso.resumenSesion(), { version: 2, fin });
  await assert.rejects(acceso.servidor.leer('datos.json', sesion), { permiso: true });
  assert.ok(invalidada);
  await assert.rejects(acceso.pedir('vigente'));
});
test('La invitación permite solo el alta. No guarda la contraseña ni abre una sesión', async (t) => {
  const invitacion = randomBytes(32).toString('hex');
  const nueva = 'Frase temporal de muestra';
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    const p = JSON.parse(op.body);
    assert.ok(!op.headers['X-Sesion']);
    assert.ok(!String(url).includes(nueva) && !String(url).includes(invitacion));
    assert.equal(p.invitacion, invitacion);
    assert.ok(['ver-invitacion', 'disponible', 'aceptar'].includes(p.accion));
    assert.equal(op.referrerPolicy, 'no-referrer');
    assert.equal(op.cache, 'no-store');
    return Response.json({ ok: true, disponible: true });
  });
  await assert.rejects(acceso.pedir('disponible', { nueva }, null));
  await assert.rejects(acceso.pedir('leer', { invitacion }, null));
  await assert.rejects(acceso.pedir('contrasena', { invitacion, nueva }, null));
  await acceso.pedir('ver-invitacion', { invitacion }, null);
  await acceso.pedir('disponible', { invitacion, nueva }, null);
  await acceso.pedir('aceptar', { invitacion, nueva }, null);
  await assert.rejects(acceso.pedir('vigente'));
  assert.deepEqual(acceso.resumenSesion(), { version: 2, fin: 0 });
});
