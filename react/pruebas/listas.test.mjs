import test from 'node:test';
import assert from 'node:assert/strict';
import { filtrarOpciones } from '../app/opciones.js';

test('La búsqueda de una familia ignora acentos, espacios exteriores y mayúsculas', () => {
  const origen = [
    { valor: '', texto: 'Sin decidir' },
    { valor: 'a', texto: 'En casa de la familia Núñez' },
    { valor: 'b', texto: 'En casa de la familia López' },
  ];
  const { visibles, activa, numeros } = filtrarOpciones(origen, ' NuNeZ ', null);
  assert.deepEqual(visibles, [origen[1]]);
  assert.equal(activa.valor, 'a');
  assert.equal(numeros, false);
  assert.equal(filtrarOpciones(origen, '', '').activa.valor, '');
  assert.equal(filtrarOpciones(origen, 'ninguna', null).activa, undefined);
  assert.equal(origen.length, 3);
});

test('El día sigue siendo de dos cifras al buscarlo o navegar con el teclado', () => {
  const dias = Array.from({ length: 31 }, (_, i) => ({
    valor: String(i + 1).padStart(2, '0'),
    texto: String(i + 1),
  }));
  assert.equal(filtrarOpciones(dias, '03', null).activa.valor, '03');
  assert.equal(filtrarOpciones(dias, '3', null).activa.valor, '03');
  assert.equal(filtrarOpciones(dias, '3', '23').activa.valor, '23');
  assert.equal(filtrarOpciones(dias, '', '31').numeros, true);
});

test('Las opciones desactivadas se muestran pero no se pueden elegir con el teclado', () => {
  const opciones = [
    { valor: 'x', texto: 'Ana', desactivada: true },
    { valor: 'y', texto: 'Andrés' },
  ];
  const { visibles, disponibles, activa } = filtrarOpciones(opciones, 'an', 'x');
  assert.equal(visibles.length, 2);
  assert.equal(disponibles.length, 1);
  assert.equal(activa.valor, 'y');
});
