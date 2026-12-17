import test from 'node:test';
import assert from 'node:assert/strict';
import { repartoCole } from '../../reparto.js';

const hijos = ['a.1','b.1','b.2'].map((k) => ({ k, f: k[0] }));
const config = () => ({ plz:{a:3,b:3}, cond:{'1l':['a']} });
const viaje = (c, s = 'l') => repartoCole(c, hijos, ['a','b'], '2026-12-21', s, 1);

test('Añadir una familia nunca coloca a sus hijos en el coche que ya existía', () => {
  const c = config();
  const primera = repartoCole(c, hijos.slice(0,1), ['a'], '2026-12-21', 'l', 1);
  assert.deepEqual(viaje(c).car.a, primera.car.a);
  assert.deepEqual(viaje(c).car.b, ['b.1','b.2']);
  assert.deepEqual(viaje(c).libres, {a:2,b:1});
  c.mov = { '2026-12-21l': {'b.2':'a'} };
  assert.deepEqual(viaje(c).car.b, ['b.1','b.2']);
});

test('Solo viaja con la otra familia el hijo aceptado y solo cambia el trayecto elegido', () => {
  const c = config(), p = {id:'p', para:'a', estado:'pendiente'};
  c.solicitudes = { '2026-12-21l': {'b.2':p} };
  for (const estado of ['pendiente','rechazada','cancelada']) {
    p.estado = estado;
    assert.deepEqual(viaje(c).libres,{a:2,b:1});
    assert.equal(viaje(c).va['b.2'],'b');
  }
  p.estado = 'aceptada';
  assert.deepEqual(viaje(c).car, {a:['a.1','b.2'],b:['b.1']});
  assert.deepEqual(viaje(c).libres,{a:1,b:2});
  assert.deepEqual(viaje(c,'r').libres,{a:2,b:1});
  assert.equal(viaje(c,'r').va['b.2'],'b');
});
