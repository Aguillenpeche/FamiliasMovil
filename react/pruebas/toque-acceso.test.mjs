import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escucharToque } from '../app/toque-acceso.js';

function simular() {
  const b = new EventTarget();
  b.getBoundingClientRect = () => ({ top: 10, left: 10, right: 180, bottom: 60 });
  let n = 0;
  const soltar = escucharToque(b, () => n++);
  function emitir(tipo, x = 25, y = 30, dos = false, detail = 1) {
    const t = { identifier: 1, clientX: x, clientY: y };
    const e = Object.assign(new Event(tipo, { cancelable: true }), {
      touches: tipo === 'touchend' ? [] : dos ? [t, { ...t, identifier: 2 }] : [t],
      changedTouches: [t], detail,
    });
    b.dispatchEvent(e);
    return e.defaultPrevented;
  }
  return { b, emitir, soltar, total: () => n };
}

test('Levantar el dedo basta para entrar. Solo se consume el clic sintético posterior', () => {
  const s = simular();
  s.emitir('touchstart');
  assert.equal(s.total(), 0);
  assert.ok(s.emitir('touchend'));
  assert.equal(s.total(), 1);
  assert.ok(s.emitir('click'));
  assert.equal(s.emitir('click', 25, 30, false, 0), false);
  s.soltar();
  s.emitir('touchstart');
  s.emitir('touchend');
  assert.equal(s.total(), 1);
});

test('Arrastrar, cancelar, tocar con dos dedos o soltar fuera del botón no envía el formulario', () => {
  const s = simular();
  s.emitir('touchstart');
  s.emitir('touchmove', 60);
  s.emitir('touchend');
  s.emitir('touchstart');
  s.emitir('touchcancel');
  s.emitir('touchend');
  s.emitir('touchstart', 25, 30, true);
  s.emitir('touchend');
  s.emitir('touchstart', 12);
  s.emitir('touchend', 6);
  s.emitir('touchstart');
  s.b.disabled = true;
  s.emitir('touchend');
  assert.equal(s.total(), 0);
});

test('Si el teclado desplaza la pantalla durante el toque, se conserva la posición inicial', () => {
  const s = simular();
  function emitir(tipo, x = 25, y = 30) {
    s.b.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), {
      pointerId: 7, isPrimary: true, button: 0, pointerType: 'touch', clientX: x, clientY: y,
    }));
  }
  emitir('pointerdown');
  emitir('pointermove', 25, 55);
  emitir('pointerup');
  assert.equal(s.total(), 0);
  emitir('pointerdown');
  emitir('pointercancel');
  emitir('pointerup');
  assert.equal(s.total(), 0);
  emitir('pointerdown');
  s.emitir('touchstart');
  s.b.getBoundingClientRect = () => ({ top: 200, bottom: 250, left: 10, right: 180 });
  emitir('pointerup');
  s.emitir('touchend');
  assert.ok(s.emitir('click'));
  assert.equal(s.total(), 1);
  s.soltar();
});

test('El botón nativo, el teclado y el envío accesible funcionan sin delegación de React', async () => {
  const { conectarEntrada } = await import('../app/toque-acceso.js');
  const campo = new EventTarget();
  campo.form = new EventTarget();
  const boton = new EventTarget();
  let total = 0;
  const quitar = conectarEntrada(campo, boton, () => total++);
  const tecla = (key, isComposing = false) => campo.dispatchEvent(
    Object.assign(new Event('keydown', { cancelable: true }), { key, isComposing }),
  );
  tecla('Enter', true);
  assert.equal(total, 0);
  tecla('Enter');
  tecla('Go');
  campo.dispatchEvent(Object.assign(new Event('beforeinput'), {inputType:'insertLineBreak'}));
  campo.form.dispatchEvent(new Event('submit', { cancelable: true }));
  boton.dispatchEvent(new Event('click', { cancelable: true }));
  assert.equal(total, 5);
  boton.disabled = true;
  tecla('Enter');
  assert.equal(total, 5);
  quitar();
  boton.disabled = false;
  tecla('Enter');
  boton.dispatchEvent(new Event('click'));
  assert.equal(total, 5);
});
