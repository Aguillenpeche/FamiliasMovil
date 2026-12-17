import test from 'node:test';
import assert from 'node:assert/strict';
import { crearNavegacion, mismaVista, vigente } from '../app/navegacion.js';

// Cada prueba abre una ventana independiente. Simular popstate permite probar
// tanto Atrás como los cierres que ya ha pintado el controlador.
function abrir(t, guardado, familia = 'a') {
  const ventana = new EventTarget();
  ventana.scrollY = 0;
  ventana.scrollTo = (_, y) => { ventana.scrollY = y; };
  const doc = new EventTarget();
  doc.querySelector = () => null;
  const entradas = [];
  let i = 0, copia;
  const hist = {
    get state() { return entradas[i]; },
    replaceState(valor) { entradas[i] = valor; },
    pushState(valor) { entradas.splice(++i, Infinity, valor); },
    back() {
      if (!i) return;
      i--;
      ventana.dispatchEvent(Object.assign(new Event('popstate'), { state: this.state }));
    },
  };
  Object.assign(globalThis, {
    window: ventana, document: doc, history: hist, MutationObserver: class { observe() {} },
  });
  const s = {
    fam: familia, token: 'sesión de prueba', data: { charlas: [] },
    vista: 'tablon', form: null, det: null,
  };
  const nav = crearNavegacion(s, {
    secciones: ['tablon', 'charlas', 'oracion', 'planes'],
    guardar: (ruta) => { copia = structuredClone(ruta); },
    mostrar: () => nav.registrar(ventana.scrollY),
  });
  t.after(() => nav.reiniciar());
  ventana.scrollY = nav.iniciar(guardado);
  function ir(cambios) {
    Object.assign(s, cambios);
    nav.registrar(ventana.scrollY);
    ventana.scrollY = 0;
  }
  return {
    s, ir, entradas, ventana, atras: () => hist.back(),
    cerrar() { ventana.dispatchEvent(new Event('pagehide')); return copia; },
  };
}

test('Atrás recorre formulario, lista e Inicio y recupera la posición de cada pantalla', async (t) => {
  const a = abrir(t);
  a.ventana.scrollY = 250;
  a.ir({ vista: 'charlas' });
  a.ventana.scrollY = 710;
  a.ir({ form: 'charla' });
  await Promise.resolve();
  assert.equal(a.entradas.length, 3);
  assert.ok(a.entradas.every((x) => Object.keys(x).join() === 'pasoFamilias'));
  a.atras();
  assert.equal(a.s.form, null);
  assert.equal(a.s.vista, 'charlas');
  assert.equal(a.ventana.scrollY, 710);
  a.atras();
  assert.equal(a.s.vista, 'tablon');
  assert.equal(a.ventana.scrollY, 250);
  assert.equal(a.cerrar().pasos.length, 1);
});

test('Cancelar y Volver consumen un único paso y no reabren el editor', async (t) => {
  const a = abrir(t);
  a.ir({ vista: 'charlas' });
  a.ir({ form: 'charla' });
  a.ir({ form: null });
  a.atras();
  assert.equal(a.s.vista, 'tablon');
  a.ir({ det: { t: 'agenda' } });
  a.ir({ mes: '2027-01', diaSel: '2027-01-20' });
  assert.equal(a.entradas.length, 2);
  a.ir({ det: null });
  await Promise.resolve();
  assert.equal(a.cerrar().pasos.length, 1);
});

test('Tras cerrar vuelve al día del calendario, respetando la sesión y la familia', async (t) => {
  const a = abrir(t);
  a.ir({ det: { t: 'agenda' } });
  a.ir({ mes: '2027-01', diaSel: '2027-01-20' });
  a.ventana.scrollY = 370;
  await Promise.resolve();
  const copia = a.cerrar();
  assert.equal(JSON.stringify(copia).includes(a.s.token), false);
  const b = abrir(t, copia);
  assert.equal(b.s.diaSel, '2027-01-20');
  assert.equal(b.ventana.scrollY, 370);
  b.atras();
  assert.equal(b.s.det, null);
  const c = abrir(t, copia, 'b');
  assert.equal(c.s.det, null);
  assert.equal(c.entradas.length, 1);
});

test('Al reabrir ignora una charla eliminada y vuelve a la lista', async (t) => {
  const a = abrir(t);
  a.ir({ vista: 'charlas' });
  a.s.data.charlas.push({ id: 'pasada' });
  a.ir({ det: { t: 'charla', id: 'pasada' } });
  a.ir({ form: 'charla:pasada' });
  await Promise.resolve();
  assert.ok(vigente(a.s, a.s.data));
  const b = abrir(t, a.cerrar());
  assert.equal(b.s.vista, 'charlas');
  assert.equal(b.s.det, null);
  assert.equal(b.s.form, null);
  assert.equal(b.entradas.length, 2);
});

test('Una sección secundaria sí cuenta como paso, una actualización de datos no', () => {
  const a = { vista: 'oracion', oraSeg: 'i' };
  assert.ok(mismaVista(a, { ...a, datos: {}, y: 100 }));
  assert.ok(!mismaVista(a, { ...a, oraSeg: 't' }));
  assert.ok(!mismaVista({ vista: 'planes', plSeg: 'q' }, { vista: 'planes', plSeg: 'c' }));
});
