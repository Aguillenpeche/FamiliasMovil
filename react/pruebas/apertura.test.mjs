import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';

globalThis.location = new URL('https://example.invalid/FamiliasMovil/react/');
globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
const grupo = { familias: [{ id: 'ejemplo' }] };
const respuesta = () => Response.json({ txt: JSON.stringify(grupo), familia: 'ejemplo', sha: 'a' });

async function preparar(t, responder, invalidar = () => {}) {
  // Cada dispositivo simulado tiene su propia sesión y su propio reloj.
  const acceso = await import('../app/acceso.js?prueba=' + encodeURIComponent(t.name));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const token = randomBytes(32).toString('hex');
  acceso.prepararAcceso('movil', invalidar);
  assert.ok(acceso.recordar(token, Math.floor(Date.now() / 1000) + 3600));
  const llamadas = [];
  t.mock.method(globalThis, 'fetch', async (_, op) => {
    llamadas.push(JSON.parse(op.body).accion);
    assert.equal(op.headers['X-Sesion'], token);
    return responder(llamadas.length, op.signal);
  });
  return { acceso, token, llamadas };
}

test('El arranque recupera un corte y una lectura incompleta sin reenviar la contraseña', async (t) => {
  const { acceso, token, llamadas } = await preparar(t, (n) => {
    if (n === 1) throw new TypeError('Corte de red');
    if (n === 2) return Response.json({ igual: true });
    return respuesta();
  });
  let avisos = 0;
  const lectura = acceso.abrirGrupo(token, () => avisos++);
  await setImmediate();
  t.mock.timers.tick(599);
  assert.deepEqual(llamadas, ['leer']);
  t.mock.timers.tick(1);
  await setImmediate();
  t.mock.timers.tick(1500);
  assert.deepEqual((await lectura).datos, grupo);
  assert.deepEqual(llamadas, ['leer', 'leer', 'leer']);
  assert.equal(avisos, 2);
});

test('Si la primera petición se bloquea, la cancela antes de abrir otra', async (t) => {
  const { acceso, token, llamadas } = await preparar(t, (n, signal) => {
    if (n > 1) return respuesta();
    return new Promise((_, rechazar) => {
      signal.addEventListener('abort', () => rechazar(signal.reason), { once: true });
    });
  });
  const lectura = acceso.abrirGrupo(token, () => {});
  t.mock.timers.tick(5000);
  await setImmediate();
  t.mock.timers.tick(600);
  assert.deepEqual((await lectura).datos, grupo);
  assert.deepEqual(llamadas, ['leer', 'leer']);
});

test('Un fallo persistente del servidor tiene un máximo de tres lecturas por apertura', async (t) => {
  const { acceso, token, llamadas } = await preparar(t, () => new Response('', { status: 503 }));
  const lectura = assert.rejects(acceso.abrirGrupo(token, () => {}), { status: 503 });
  await setImmediate();
  t.mock.timers.tick(600);
  await setImmediate();
  t.mock.timers.tick(1500);
  await lectura;
  assert.deepEqual(llamadas, ['leer', 'leer', 'leer']);
});

for (const status of [401, 403, 429]) {
  test('No repite un rechazo ' + status + ' aunque falte el cuerpo de la respuesta', async (t) => {
    let invalidada = false;
    const { acceso, token, llamadas } = await preparar(t,
      () => new Response('', { status }),
      () => { invalidada = true; },
    );
    await assert.rejects(acceso.abrirGrupo(token, () => assert.fail()), { status });
    assert.equal(invalidada, status === 401);
    assert.deepEqual(llamadas, ['leer']);
  });
}

test('Una sesión cerrada durante la pausa no se vuelve a usar', async (t) => {
  const { acceso, token, llamadas } = await preparar(t, () => { throw new TypeError('Corte de red'); });
  const lectura = assert.rejects(acceso.abrirGrupo(token, () => {}), /Sesión cerrada/);
  await setImmediate();
  await acceso.cerrarAcceso();
  t.mock.timers.tick(600);
  await lectura;
  assert.deepEqual(llamadas, ['leer', 'salir']);
});

test('Los reintentos de apertura no se aplican al guardar', async (t) => {
  const { acceso, token, llamadas } = await preparar(t, () => { throw new TypeError('Corte de red'); });
  await assert.rejects(acceso.servidor.escribir('datos.json', '{}', 'x', token), TypeError);
  t.mock.timers.tick(22000);
  assert.deepEqual(llamadas, ['guardar']);
});
