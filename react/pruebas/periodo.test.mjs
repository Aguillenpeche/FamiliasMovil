import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEdicionPeriodo } from '../app/periodo.js';

const navidad = { d: '2026-12-23', h: '2027-01-06', t: 'Navidad' };
const fiesta = { d: '2027-02-01', h: '', t: 'Fiesta local' };
function formulario() {
  const elements = { d: { value: '' }, h: { value: '' }, t: { value: '' } };
  const boton = { disabled: false };
  return {
    elements, boton, dataset: {},
    querySelector: () => boton,
    reset() { for (const campo of Object.values(elements)) campo.value = ''; },
    valores() { return Object.fromEntries(Object.entries(elements).map(([k, e]) => [k, e.value])); },
  };
}
function editar(editor, form, valores) {
  for (const k in valores) form.elements[k].value = valores[k];
  editor.leer(form);
}

test('El fin de Deshacer no reemplaza los campos ni reescribe una fecha en curso', () => {
  const editor = crearEdicionPeriodo(() => {});
  const f = formulario();
  editor.montar(f);
  editar(editor, f, navidad);
  Object.defineProperty(f.elements.t, 'value', { writable: false });
  editor.montar(f);
  assert.deepEqual(f.valores(), navidad);
  assert.equal(f.dataset.pendiente, '1');
});

test('La confirmación anterior no borra el periodo siguiente ni duplica el envío', async () => {
  const editor = crearEdicionPeriodo(() => {});
  const f = formulario();
  editor.montar(f);
  editar(editor, f, fiesta);
  let terminar;
  const pendiente = editor.guardar(f, (datos) => {
    assert.deepEqual(datos, fiesta);
    return new Promise((ok) => { terminar = ok; });
  });
  assert.equal(f.boton.disabled, true);
  assert.equal(await editor.guardar(f, () => assert.fail()), false);
  editar(editor, f, navidad);
  terminar(true);
  assert.ok(await pendiente);
  assert.deepEqual(f.valores(), navidad);
  assert.deepEqual(editor.borrador(), navidad);
  assert.equal(f.boton.disabled, false);
  assert.equal(f.dataset.pendiente, '1');
});

test('Un fallo conserva los tres campos. Solo se vacían al confirmar el reintento', async () => {
  const editor = crearEdicionPeriodo(() => {});
  const f = formulario();
  editor.montar(f);
  editar(editor, f, navidad);
  assert.equal(await editor.guardar(f, async () => false), false);
  assert.deepEqual(editor.borrador(), navidad);
  assert.deepEqual(f.valores(), navidad);
  assert.equal(f.boton.disabled, false);
  assert.ok(await editor.guardar(f, async () => true));
  assert.equal(editor.borrador(), null);
  assert.deepEqual(f.valores(), { d: '', h: '', t: '' });
  assert.equal(f.dataset.pendiente, undefined);
});

test('Cambiar de pestaña o recargar permite recuperar solo los tres campos del periodo', () => {
  const editor = crearEdicionPeriodo(() => {});
  const f = formulario();
  editor.montar(f);
  editar(editor, f, fiesta);
  editor.montar(null);
  const g = formulario();
  editor.montar(g);
  assert.deepEqual(g.valores(), fiesta);
  const recarga = crearEdicionPeriodo(() => {});
  recarga.recuperar({ ...editor.borrador(), extra: 'ignorar' });
  assert.deepEqual(recarga.borrador(), fiesta);
  const h = formulario();
  recarga.montar(h);
  assert.deepEqual(h.valores(), fiesta);
  editar(recarga, h, { d: '', h: '', t: '' });
  assert.equal(recarga.borrador(), null);
  assert.equal(h.dataset.pendiente, undefined);
});

test('Salir y volver antes de la respuesta no borra una nueva edición del mismo día', async () => {
  const editor = crearEdicionPeriodo(() => {});
  const f = formulario();
  editor.montar(f);
  editar(editor, f, fiesta);
  const pendiente = editor.guardar(f, async () => true);
  editor.montar(null);
  const g = formulario();
  editor.montar(g);
  assert.ok(g.boton.disabled);
  editar(editor, g, { t: 'Fiesta del colegio' });
  await pendiente;
  assert.equal(g.boton.disabled, false);
  assert.deepEqual(g.valores(), { ...fiesta, t: 'Fiesta del colegio' });
});
