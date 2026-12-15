import test from 'node:test';
import assert from 'node:assert/strict';
import { copiasGrupo, validarGrupo } from '../app/copiasGrupo.js';

function simular(cambiar = {}) {
  const antes = JSON.stringify({
    familias: [{ id: 'f1', nombre: 'Familia ficticia' }],
    grupo: 'Hoy',
  });
  const ayer = JSON.stringify({ familias: [], grupo: 'Ayer' });
  const s = { token: 'permiso-de-prueba', data: JSON.parse(antes), sha: 'A' };
  const registro = [],
    manuales = [];
  const servicio = copiasGrupo({
    admin: true,
    demo: false,
    sesion: () => s,
    ocupado: () => false,
    bloquear: (v) => registro.push(v),
    listar: async () => [{ name: 'datos-2026-12-13.json', sha: 'C' }, { name: 'otras.json' }],
    leer: async (p) => (p === 'datos.json' ? { txt: antes, sha: 'A' } : { txt: ayer, sha: 'C' }),
    escribir: async (ruta, txt, sha) => {
      registro.push(['guardar', ruta, sha, txt]);
      return { sha: 'B' };
    },
    aplicar: (d) => registro.push(d.grupo),
    cifra: async (t) => ({ contenido: t }),
    descifra: async (o) => o.contenido,
    comprobarFicha: async () => {},
    historial: {
      listar: async () => [],
      guardar: async (tipo, valor) => {
        registro.push(tipo);
        manuales.push(valor);
      },
      leer: async (id) => manuales[id],
    },
    ...cambiar,
  });
  return { servicio, registro, manuales, antes, ayer, s };
}
async function elegir(servicio) {
  const { filas } = await servicio.listar();
  assert.equal(filas.length, 1);
  assert.equal(filas[0].dia, '2026-12-13');
  return servicio.preparar(filas[0]);
}
test('Restauración semanal con copia previa del estado real y control de revisión', async () => {
  const { servicio, registro, manuales, antes, ayer } = simular();
  const copia = await elegir(servicio);
  assert.deepEqual(registro, []);
  await servicio.restaurar(copia);
  assert.deepEqual(registro, [
    true,
    'seguridad',
    ['guardar', 'datos.json', 'A', ayer],
    'Ayer',
    false,
  ]);
  assert.equal(JSON.parse(JSON.parse(manuales[0]).contenido.contenido).txt, antes);
});
test('La confirmación caduca si cambia el grupo mientras se elige o mientras se guarda', async () => {
  const { servicio, registro, s } = simular();
  const previa = await elegir(servicio);
  s.sha = 'otro';
  await assert.rejects(servicio.restaurar(previa), /grupo ha cambiado/);
  assert.deepEqual(registro, []);
  const otra = simular({ escribir: async () => ({ choque: true }) });
  await assert.rejects(otra.servicio.restaurar(await elegir(otra.servicio)), /Otra persona/);
  assert.deepEqual(otra.registro, [true, 'seguridad', false]);
});
test('No se escribe si falta espacio o si una ficha no se puede descifrar', async () => {
  const lleno = simular({
    historial: {
      listar: async () => [],
      guardar: async () => {
        throw Error('lleno');
      },
    },
  });
  await assert.rejects(lleno.servicio.restaurar(await elegir(lleno.servicio)), /lleno/);
  assert.deepEqual(lleno.registro, [true, false]);
  const fichas = simular({
    comprobarFicha: async () => {
      throw Error();
    },
  });
  const c = await elegir(fichas.servicio);
  c.txt = JSON.stringify({ familias: [], fichas: { f1: { i: 'x', c: 'y' } } });
  await assert.rejects(fichas.servicio.restaurar(c), /fichas/);
  assert.deepEqual(fichas.registro, [true, false]);
});
test('Solo Administración puede listar y restaurar. La demostración no consulta el grupo', async () => {
  const familia = simular({ admin: false });
  await assert.rejects(familia.servicio.listar());
  await assert.rejects(familia.servicio.crear());
  await assert.rejects(familia.servicio.restaurar({}));
  const demo = simular({ demo: true });
  assert.deepEqual((await demo.servicio.listar()).filas, []);
  await assert.rejects(demo.servicio.preparar({ tipo: 'semanal', id: 'datos-2026-12-13.json' }));
  await assert.rejects(demo.servicio.preparar({ tipo: 'semanal', id: '../datos.json' }));
});
test('La copia manual no publica ningún fichero y no incorpora el permiso', async () => {
  const { servicio, registro, manuales, antes } = simular();
  await servicio.crear();
  assert.deepEqual(registro, ['manual']);
  assert.ok(!manuales[0].includes('permiso-de-prueba'));
  const copia = await servicio.preparar({ tipo: 'manual', id: 0 });
  assert.equal(copia.txt, antes);
  for (const mal of [
    {},
    { familias: [{}] },
    { familias: [], token: 'x' },
    { familias: [], charlas: 1 },
  ])
    assert.throws(() => validarGrupo(JSON.stringify(mal)));
});

test('Las copias nuevas sobreviven a la renovación de sesión y las de la versión uno siguen disponibles', async () => {
  let anterior = false;
  const { servicio, manuales, s, antes } = simular({
    clavePropia: async () => 'material-ficticio',
    cifra: async (t, k) => {
      assert.equal(k, 'copiasgrupo2:material-ficticio');
      return { t };
    },
    descifra: async (c, k) => {
      assert.equal(k, 'copiasgrupo2:material-ficticio');
      return c.t;
    },
    abrirAnterior: async (c) => {
      anterior = true;
      return c.t;
    },
  });
  await servicio.crear();
  s.token = 'otra-sesion';
  assert.equal(JSON.parse(manuales[0]).version, 2);
  assert.equal((await servicio.preparar({ id: 0 })).txt, antes);
  assert.ok(!anterior);
  const vieja = JSON.stringify({ ...JSON.parse(manuales[0]), version: 1 });
  assert.equal(
    (await servicio.archivo({ size: vieja.length, text: async () => vieja })).txt,
    antes,
  );
  assert.ok(anterior);
});
