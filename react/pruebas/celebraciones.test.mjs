import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
globalThis.location = new URL('https://ejemplo.invalid/FamiliasMovil/react/');
const { crearAgenda } = await import('../../agenda.js');
const { hoyStr } = await import('../../utilidades.js');
const { resumenCelebraciones, listaCelebracion } = await import('../app/celebraciones.js');
const { vigente } = await import('../app/navegacion.js');
const hoy = hoyStr();
const md = hoy.slice(5);
const grupo = (compartidos, propios = [], mes) => crearAgenda({
  S: {
    fam: 'a', mes,
    data: {
      familias: [{ id: 'a', nombre: 'Familia Sol', boda: md }, { id: 'b', nombre: 'Familia Mar', boda: md }],
      cumplesGrupo: compartidos,
    },
  },
  miembros: (id) => id === 'a' ? propios : [],
}).eventosAgenda();
const deGrupo = (nombre, otros = {}) => ({ familia: 'b', md, nombre, ...otros });

test('Inicio cuenta a todas las personas y matrimonios sin adelantar los nombres', () => {
  const eventos = grupo(['Sofía', 'Luis', 'Ana', 'Clara', 'David', 'Marta', 'Leo'].map((n, i) =>
    deGrupo(n, i === 1 ? { hoy, edad: 1 } : {})));
  const inicio = resumenCelebraciones(eventos, hoy);
  assert.match(inicio, /Hoy cumplen años 7 personas/);
  assert.match(inicio, /Hoy lo celebran 2 matrimonios/);
  assert.doesNotMatch(inicio, /Familia Mar|Sofía/);
  const c = listaCelebracion('cumples', eventos, hoy);
  assert.equal(c.match(/<li>/g).length, 7);
  assert.ok(c.indexOf('Ana') < c.indexOf('Sofía'));
  assert.equal(c.match(/celebra-edad/g).length, 1);
  assert.match(c, />1 año</);
  const b = listaCelebracion('bodas', eventos, hoy);
  assert.equal(b.match(/<li>/g).length, 2);
  assert.match(b, /Familia Mar.*Familia Sol/s);
  assert.doesNotMatch(b, /Sofía|celebra-edad/);
});

test('Evita duplicar la familia propia y respeta a quienes tienen el mismo nombre', () => {
  const eventos = grupo([
    deGrupo('Ana', { familia: 'a' }), deGrupo('Ana'), deGrupo('Ana'),
    deGrupo('Ignorar', { familia: 'ausente' }),
  ], [{ n: 'Eva', f: '2000-' + md, r: 'p' }]);
  assert.deepEqual(eventos[hoy].filter(e => e.t === 'c').map(e => e.x.nombre), ['Eva', 'Ana', 'Ana']);
  const c = listaCelebracion('cumples', eventos, hoy);
  assert.equal(c.match(/celebra-edad/g).length, 1);
  assert.match(c, new RegExp('>' + (Number(hoy.slice(0,4)) - 2000) + ' años<'));
});

test('Oculta edades caducadas, escapa nombres y contempla el singular', () => {
  const eventos = grupo([deGrupo('A<b>', { edad: 39, hoy: '1997-12-29' })]);
  const c = listaCelebracion('cumples', eventos, hoy);
  assert.match(c, /Hoy cumple años 1 persona/);
  assert.match(c, /A&lt;b&gt;/);
  assert.doesNotMatch(c, /celebra-edad/);
  assert.match(resumenCelebraciones({ [hoy]: [{ t: 'b' }] }, hoy), /Hoy lo celebra 1 matrimonio/);
});

test('Sin celebraciones muestra el próximo mes, incluso en fin de año, sin edades', () => {
  const dia = '2029-12-26';
  const eventos = { '2030-01-25': [{ t: 'c', x: { nombre: 'Dentro', cumple: 9 } }],
    '2030-01-26': [{ t: 'c', x: { nombre: 'Fuera' } }] };
  const c = listaCelebracion('cumples', eventos, dia);
  assert.match(c, /Hoy no hay cumpleaños/);
  assert.match(c, /Próximos 30 días.*Dentro/s);
  assert.doesNotMatch(c, /Fuera|celebra-edad/);
  assert.match(listaCelebracion('bodas', eventos, dia), /Tampoco hay fechas/);
});

test('Los días inexistentes no pasan a marzo y se conservan las rutas de ambos listados', () => {
  const nacimientos = [deGrupo('Ana', { md: '02-29' }), deGrupo('Error', { md: '02-30' })];
  const bis = grupo(nacimientos, [], '2044-02');
  assert.equal(bis['2044-02-29'].filter(e => e.t === 'c').length, 1);
  assert.equal(bis['2044-02-30'], undefined);
  const normal = grupo(nacimientos, [], '2045-02');
  assert.equal(normal['2045-02-29'], undefined);
  assert.ok(!normal['2045-03-01']?.some(e => e.t === 'c'));
  for (const t of ['cumples', 'bodas']) assert.ok(vigente({ vista: 'tablon', det: { t } }, {}));
});
