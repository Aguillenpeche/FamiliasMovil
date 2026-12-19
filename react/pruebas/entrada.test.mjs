import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

globalThis.location = new URL('https://example.invalid/FamiliasMovil/react/');
globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
const modulo = (t) => import('../app/acceso.js?entrada=' + encodeURIComponent(t.name));
const sesion = () => ({
  sesion: randomBytes(32).toString('hex'),
  familia: 'ejemplo',
  fin: Math.floor(Date.now() / 1000) + 3600,
});

test('El acceso bloqueado termina, no reenvía la contraseña y permite un nuevo intento', async (t) => {
  const acceso = await modulo(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const peticiones = [];
  const datos = sesion();
  t.mock.method(globalThis, 'fetch', async (_, op) => {
    const { accion } = JSON.parse(op.body);
    peticiones.push(accion);
    if (peticiones.length > 1) return Response.json(datos);
    return new Promise((_, no) => op.signal.addEventListener('abort', () => no(op.signal.reason)));
  });
  const intento = acceso.autenticar('muestra');
  t.mock.timers.tick(18000);
  await assert.rejects(intento, e => /tarda en responder/.test(acceso.mensajeAcceso(e)));
  assert.deepEqual(peticiones, ['entrar']);
  assert.equal(acceso.resumenSesion().fin, 0);
  assert.deepEqual(await acceso.autenticar('muestra'), datos);
  assert.deepEqual(peticiones, ['entrar', 'entrar']);
  await acceso.cerrarAcceso();
});

test('Una respuesta incompleta nunca deja un permiso utilizable', async (t) => {
  const acceso = await modulo(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...sesion(), familia: null }));
  await assert.rejects(acceso.autenticar('muestra'), SyntaxError);
  await assert.rejects(acceso.pedir('vigente'));
  assert.equal(acceso.resumenSesion().fin, 0);
});

test('Una respuesta sin texto distingue la clave, el límite de intentos y la caída del servicio', async (t) => {
  const acceso = await modulo(t);
  for (const [status, aviso] of [[401, /contraseña/], [429, /Espera/], [503, /servicio/]]) {
    const simular = t.mock.method(globalThis, 'fetch', async () => new Response('', { status }));
    await assert.rejects(acceso.autenticar('muestra'), e => aviso.test(acceso.mensajeAcceso(e)));
    assert.equal(simular.mock.callCount(), 1);
    simular.mock.restore();
  }
});

test('El temporizador respeta la caducidad aunque haya que comprobarla por tramos', async (t) => {
  const acceso = await modulo(t);
  const ahora = 1800000000000;
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: ahora });
  let cerradas = 0;
  acceso.prepararAcceso('movil', () => cerradas++);
  const ms = 30 * 86400 * 1000;
  assert.ok(acceso.recordar(sesion().sesion, (ahora + ms) / 1000));
  t.mock.timers.tick(2147483647);
  t.mock.timers.tick(ms - 2147483647 - 1);
  assert.equal(cerradas, 0);
  t.mock.timers.tick(1);
  assert.equal(cerradas, 1);
  assert.equal(acceso.resumenSesion().fin, 0);
});
