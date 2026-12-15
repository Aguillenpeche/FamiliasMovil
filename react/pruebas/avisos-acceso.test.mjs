import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = new URL('https://example.invalid/FamiliasMovil/react/');
globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
const { crearAvisos } = await import('../../avisos.js');
const { ST, set } = await import('../../almacen.js');

test('El móvil vincula los avisos al perfil correcto sin repetir el envío de cumpleaños', async () => {
  const enviados = [], memoria = new Map();
  const sub = { endpoint: 'https://example.invalid/ejemplo', keys: { auth: 'prueba' } };
  const pushManager = {
    getSubscription: async () => ({ toJSON: () => sub, unsubscribe: async () => true }),
  };
  const serviceWorker = { ready: Promise.resolve({ pushManager }) };
  const Notification = { permission: 'granted', requestPermission: async () => 'granted' };
  globalThis.window = { Notification, PushManager: class {} };
  globalThis.Notification = Notification;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true, value: { userAgent: 'iPhone', platform: 'iPhone', standalone: true, serviceWorker },
  });
  globalThis.localStorage = { getItem: k => memoria.get(k), setItem: (k,v) => memoria.set(k,v) };
  ST.avisar = async (x) => enviados.push(x);
  set('push', '1');
  const S = { fam: 'uno', data: {} };
  const avisos = crearAvisos({
    S, DEV: 'simulado', FICHAS: { uno: { m: [] } }, guardando: () => assert.fail(),
    alerta() {}, estado() {}, pinta() {},
  });
  assert.match(avisos.bloqueAvisos(), /push-on/);
  await avisos.activarAvisos();
  assert.deepEqual(enviados, [sub]);
  assert.match(avisos.bloqueAvisos(), /push-off/);
  avisos.asegurarCumples();
  S.fam = 'dos';
  assert.match(avisos.bloqueAvisos(), /push-on/);
  S.fam = 'uno';
  await avisos.desactivarAvisos();
  assert.deepEqual(enviados, [sub, null]);
  assert.match(avisos.bloqueAvisos(), /push-on/);
});
