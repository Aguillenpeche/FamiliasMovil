import test from 'node:test';
import assert from 'node:assert/strict';
import { retirarPortada } from '../app/inicio.js';

function simular(t, transcurrido, reducir = false) {
  const app = { inert: false };
  const animaciones = [];
  function animate(fotogramas, opciones) {
    const animacion = { fotogramas, ...opciones };
    animaciones.push(animacion);
    return animacion;
  }
  const portada = {
    animate,
    querySelector: (selector) => (selector === 'div' ? { animate } : null),
    remove: t.mock.fn(),
  };
  const movimiento = Object.assign(new EventTarget(), { matches: reducir });
  globalThis.document = { getElementById: () => portada };
  globalThis.matchMedia = () => movimiento;
  t.after(() => {
    delete globalThis.document;
    delete globalThis.matchMedia;
  });
  t.mock.method(performance, 'now', () => 50 + transcurrido);
  t.mock.method(performance, 'getEntriesByName', () => [{ startTime: 50 }]);
  return { app, portada, animaciones, movimiento };
}

test('Con la app en caché, la marca sale antes que el fondo y el acceso queda operativo', (t) => {
  const { app, portada, animaciones } = simular(t, 100);
  retirarPortada(app);
  const [logo, fondo] = animaciones;
  assert.equal(logo.delay, 1500);
  assert.ok(fondo.delay > logo.delay);
  assert.equal(fondo.delay + fondo.duration - logo.delay, 900);
  assert.ok(app.inert);
  logo.onfinish();
  assert.ok(!app.inert && portada.inert);
  fondo.onfinish();
  assert.equal(portada.remove.mock.callCount(), 1);
});

test('Una carga lenta ya cubre la permanencia y el fundido se puede interrumpir', (t) => {
  const { app, portada, animaciones, movimiento } = simular(t, 3500);
  retirarPortada(app);
  assert.equal(animaciones[0].delay, 0);
  movimiento.dispatchEvent(new Event('change'));
  assert.equal(portada.remove.mock.callCount(), 1);
  assert.equal(app.inert, false);
});

for (const error of [true, false]) {
  test(error ? 'El error se ve de inmediato' : 'Reducir movimiento evita el fundido', (t) => {
    const { app, portada, animaciones } = simular(t, 20, !error);
    retirarPortada(app, error);
    assert.equal(animaciones.length, 0);
    assert.equal(portada.remove.mock.callCount(), 1);
    assert.equal(app.inert, false);
  });
}
