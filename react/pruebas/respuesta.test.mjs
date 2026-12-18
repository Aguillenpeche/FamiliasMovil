import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const fuente = readFileSync(new URL('../app/transiciones.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(fuente, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function pantalla() {
  const acciones = [];
  const exports = {};
  const reduccion = new EventTarget();
  reduccion.matches = false;
  const main = {
    animate() {
      acciones.push('entrada');
      return { cancel() { acciones.push('cancelar'); } };
    },
  };
  const document = {
    querySelector: (selector) => selector === 'main' ? main : null,
    startViewTransition() { acciones.push('captura'); },
  };
  runInNewContext(outputText, { exports, document, matchMedia: () => reduccion });
  return { ...exports, acciones, reduccion, document, main };
}

test('Cada toque cambia la vista de inmediato aunque siga la animación anterior', () => {
  const { cambiar, alMostrar, acciones } = pantalla();
  cambiar('tab', () => {
    acciones.push('charlas');
    alMostrar('charlas', 'tablon');
  });
  assert.deepEqual(acciones, ['charlas', 'entrada']);
  cambiar('tab', () => acciones.push('planes'));
  assert.deepEqual(acciones, ['charlas', 'entrada', 'planes', 'cancelar', 'entrada']);
});

test('Cerrar un formulario con su propio botón anidado solo anima la vista final', () => {
  const { cambiar, acciones } = pantalla();
  cambiar('back', () => cambiar('back', () => acciones.push('cerrar')));
  assert.deepEqual(acciones, ['cerrar', 'entrada']);
});

test('Reducir movimiento detiene la animación y mantiene activos los controles', () => {
  const { cambiar, acciones, reduccion, document, main } = pantalla();
  cambiar('forward', () => acciones.push('abrir'));
  reduccion.matches = true;
  reduccion.dispatchEvent(new Event('change'));
  cambiar('back', () => acciones.push('volver'));
  reduccion.matches = false;
  document.hidden = true;
  cambiar('tab', () => acciones.push('oculta'));
  document.hidden = false;
  delete main.animate;
  cambiar('tab', () => acciones.push('sin animaciones'));
  assert.deepEqual(acciones, ['abrir', 'entrada', 'cancelar', 'volver', 'oculta', 'sin animaciones']);
});
