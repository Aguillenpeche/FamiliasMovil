import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { documentElement: { dataset: { mode: 'familias' } } };
globalThis.location = new URL('https://ejemplo.invalid/FamiliasMovil/react/?demo');
const { crearActividades } = await import('../../actividades.js');
const { crearAgenda } = await import('../../agenda.js');

const S = { data: { familias: [], charlas: [] } };
const famNombre = (id) => (id === 'f1' ? 'Familia A' : '');
const a = crearActividades({
  S,
  famNombre,
  esNuevo: () => false,
  diaDe: (dia) => new Date(dia + 'T12:00'),
});
const agenda = crearAgenda({ S, famNombre, GRUPO: a.GRUPO });

function leer(valores) {
  const datos = { dia: '2034-11-20', modo: 'sep', ...valores };
  const elements = Object.fromEntries(Object.entries(datos).map(([k, value]) => [k, { value }]));
  return a.leeCharla({ elements });
}

test('Cada tema sigue a su grupo en la ficha, la agenda y el texto compartido', () => {
  const c = leer({
    titulo: 'Inactivo',
    h_tema: '  La amistad  ',
    h_hora: '21:30',
    h_casa: 'f1',
    h_da: 'Juan',
    m_tema: 'Escuchar <y> servir',
    m_hora: '20:00',
    m_casa: '_',
    m_lugar: 'Salón',
    m_da: 'Ana',
  });
  assert.equal(a.errorCharla(c), null);
  assert.deepEqual(
    c.ses.map((s) => s.tema),
    ['La amistad', 'Escuchar <y> servir'],
  );
  assert.doesNotMatch(JSON.stringify(c), /Inactivo/);
  const html = a.tarjetaCharla(c);
  assert.match(
    html,
    /Hombres.*La amistad.*21:30.*Familia A.*Juan.*Mujeres.*Escuchar &lt;y&gt; servir.*20:00.*Salón.*Ana/,
  );
  assert.doesNotMatch(html, /<y>/);
  assert.match(a.formCharla(c), /name="m_tema"[^>]+value="Escuchar &lt;y&gt; servir"/);
  assert.match(a.resumenTemas(c), /Hombres · La amistad<br>Mujeres · Escuchar &lt;y&gt; servir/);
  assert.match(
    a.textoCharla(c),
    /Hombres · La amistad · 21:30.*Juan\nMujeres · Escuchar <y> servir · 20:00.*Ana/,
  );
  S.data.charlas = [c];
  const eventos = agenda.eventosAgenda()[c.dia];
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].h, '20:00');
  const fila = agenda.filaAgenda(c.dia, eventos[0]);
  assert.match(
    fila,
    /La amistad.*Hombres · 21:30.*Familia A.*Escuchar &lt;y&gt; servir.*Mujeres · 20:00.*Salón/,
  );
});

test('Se requieren los dos temas aunque quede texto en la modalidad conjunta', () => {
  const datos = { titulo: 'Inactivo', h_tema: 'Vida', m_tema: 'Familia' };
  for (const campo of ['h_tema', 'm_tema']) {
    assert.equal(a.errorCharla(leer({ ...datos, [campo]: '   ' }))[0], campo);
  }
  const igual = leer({ h_tema: 'La fe', m_tema: 'La fe' });
  assert.equal(igual.titulo, 'La fe');
  assert.equal(igual.ses.length, 2);
  assert.equal(a.errorCharla(igual), null);
});

test('Las charlas conjuntas y las de jóvenes usan solo el tema común', () => {
  const datos = { h_tema: 'Inactivo', m_tema: 'Inactivo', titulo: 'La libertad' };
  for (const modo of ['jun', 'jov']) {
    const c = leer({ ...datos, modo, u_da: 'Luis' });
    assert.equal(a.errorCharla(c), null);
    assert.deepEqual(
      c.ses.map((s) => s.g),
      [modo === 'jun' ? 't' : 'j'],
    );
    assert.equal(c.titulo, 'La libertad');
    assert.doesNotMatch(JSON.stringify(c), /Inactivo/);
    assert.equal(a.textoCharla(c).split(c.titulo).length, 2);
    assert.equal(a.errorCharla(leer({ ...datos, modo, titulo: ' ' }))[0], 'titulo');
  }
  assert.equal(a.errorCharla(leer({ ...datos, modo: 'jov' }))[0], 'u_da');
});

test('Una charla antigua rellena los dos temas sin modificar su ficha original', () => {
  const c = {
    id: 'antes',
    modo: 'sep',
    dia: '2021-01-03',
    titulo: 'Oración y familia',
    ses: [
      { g: 'm', hora: '19:00' },
      { g: 'h', hora: '20:00' },
    ],
    asis: { f1: 'si' },
  };
  const original = structuredClone(c);
  const form = a.formCharla(c);
  for (const grupo of ['h', 'm']) {
    assert.match(form, new RegExp('name="' + grupo + '_tema"[^>]+value="Oración y familia"'));
  }
  assert.match(a.tarjetaCharla(c), /Oración y familia/);
  assert.equal(a.resumenTemas(c), c.titulo);
  assert.deepEqual(c, original);
});
