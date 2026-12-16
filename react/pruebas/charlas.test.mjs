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
  const datos = { dia: '2034-11-20', ...valores };
  const elements = Object.fromEntries(Object.entries(datos).map(([k, value]) => [k, { value }]));
  return a.leeCharla({ elements });
}

// Simula la edición de una convocatoria doble ya guardada en versiones anteriores.
function anterior(valores) {
  return leer({ id: 'existente', modo: 'sep', ...valores });
}

test('Cada tema sigue a su grupo en la ficha, la agenda y el texto compartido', () => {
  const c = anterior({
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

test('La edición de una ficha antigua conserva los dos temas', () => {
  const datos = { titulo: 'Inactivo', h_tema: 'Vida', m_tema: 'Familia' };
  for (const campo of ['h_tema', 'm_tema']) {
    assert.equal(a.errorCharla(anterior({ ...datos, [campo]: '   ' }))[0], campo);
  }
  const igual = anterior({ h_tema: 'La fe', m_tema: 'La fe' });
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

const { responderCharla, respuestaCharla, charlasPorDia } = await import('../../actividades.js');
const { ymd } = await import('../../utilidades.js');
function dia(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
}
const dosDias = () => ({
  ...anterior({
    h_tema: 'Escuchar', m_tema: 'Ayudar',
    h_hora: '20:15', m_hora: '19:30', h_dia: dia(9), m_dia: dia(3),
    h_casa: 'f1', m_casa: '_', m_lugar: 'Salón',
  }),
  id: 'dos', asis: {},
});

test('Cada día muestra solo su tema, hora y grupo, aunque mujeres sea antes', () => {
  const c = dosDias();
  S.data.charlas = [c];
  S.fam = 'f1';
  const original = structuredClone(c);
  assert.equal(c.dia, dia(3));
  assert.deepEqual(a.charlasProx().map((x) => x.dia), [dia(3), dia(9)]);
  const ev = agenda.eventosAgenda();
  assert.equal(ev[dia(3)][0].h, '19:30');
  assert.equal(ev[dia(9)][0].h, '20:15');
  const mujeres = agenda.filaAgenda(dia(3), ev[dia(3)][0]);
  assert.match(mujeres, /Ayudar.*Mujeres.*19:30.*Salón/);
  assert.doesNotMatch(mujeres, /Hombres|Escuchar/);
  const hombres = a.tarjetaCharla(ev[dia(9)][0].x);
  assert.match(hombres, /Charla de hombres.*Escuchar.*20:15.*data-k="h"/);
  assert.doesNotMatch(hombres, /Ayudar|data-k="m"/);
  assert.match(a.textoCharla(c), /Mujeres · Ayudar · 19:30, Salón\n[^\n]+\nHombres · Escuchar · 20:15/);
  assert.match(a.formCharla(c), new RegExp('name="m_dia"[^>]+value="' + dia(3) + '"'));
  assert.match(a.formCharla(c), new RegExp('name="h_dia"[^>]+value="' + dia(9) + '"'));
  assert.deepEqual(c, original);
});
test('Una fecha vacía nunca se sustituye por la del otro grupo ni por la conjunta', () => {
  for (const campo of ['h_dia', 'm_dia']) {
    const c = anterior({ h_tema: 'A', m_tema: 'B', h_dia: dia(2), m_dia: dia(4), [campo]: '' });
    assert.equal(a.errorCharla(c)[0], campo);
  }
  const conjunta = leer({ modo: 'jun', titulo: 'C', dia: '', h_dia: dia(3) });
  assert.equal(a.errorCharla(conjunta)[0], 'dia');
});
test('Las cuatro combinaciones son independientes, también en una charla conjunta', () => {
  for (const c of [dosDias(), leer({modo:'jun', titulo:'Todos', dia:dia(3)})]) {
    const dh = c.modo === 'jun' ? c.dia : dia(9);
    for (const h of ['si', 'no']) for (const m of ['si', 'no']) {
      c.asis = { otra: 'no' };
      assert.equal(responderCharla(c, 'f1', 'h', dh, h), true);
      assert.equal(responderCharla(c, 'f1', 'm', dia(3), m), true);
      assert.deepEqual(c.asis, { otra: 'no', f1: { h, m } });
      assert.equal(responderCharla(c, 'f1', 'h', dh, ''), true);
      assert.deepEqual(c.asis.f1, { m });
      assert.equal(responderCharla(c, 'f1', 'm', dia(3), ''), true);
      assert.deepEqual(c.asis, { otra: 'no' });
    }
  }
});
test('Solo se recuerda la respuesta que falta y nunca la de un día pasado', () => {
  const c = dosDias();
  S.fam = 'f1';
  S.data.charlas = [c];
  assert.deepEqual(a.pendientesCharlas().map((x) => x.det[2]), [dia(3), dia(9)]);
  responderCharla(c, 'f1', 'm', dia(3), 'no');
  assert.deepEqual(a.pendientesCharlas().map((x) => x.det[2]), [dia(9)]);
  c.asis = {};
  c.ses[1].dia = c.dia = dia(-1);
  assert.equal(responderCharla(c, 'f1', 'm', dia(3), 'si'), false);
  assert.equal(responderCharla(c, 'f1', 'm', dia(-1), 'si'), false);
  assert.deepEqual(a.charlasProx().map((x) => x.dia), [dia(9)]);
  assert.doesNotMatch(a.tarjetaCharla(charlasPorDia(c)[0]), /ch-asis|ch-casa/);
  assert.match(a.vCharlas(), /Charla de hombres.*Últimas charlas.*Ayudar/);
  c.ses[0].dia = dia(32);
  assert.deepEqual(a.pendientesCharlas(), []);
});
test('La primera respuesta individual conserva la del otro cónyuge y las de otras familias', () => {
  const c = dosDias();
  c.asis = { f1: 'si', f2: 'no' };
  for (const s of c.ses) delete s.dia;
  assert.equal(respuestaCharla(c, 'f1', 'm'), 'si');
  responderCharla(c, 'f1', 'm', c.dia, 'no');
  assert.deepEqual(c.asis, { f1: { h: 'si', m: 'no' }, f2: 'no' });
  assert.equal(charlasPorDia(c).length, 1);
  assert.match(a.formCharla(c), new RegExp('name="h_dia"[^>]+value="' + c.dia + '"'));
});
test('Para jóvenes se conserva una sola respuesta familiar', () => {
  const c = leer({ modo: 'jov', titulo: 'Jóvenes', u_da: 'Adulto', dia: dia(1) });
  assert.equal(responderCharla(c, 'f1', 'h', c.dia, 'si'), false);
  assert.equal(responderCharla(c, 'f1', 'j', c.dia, 'si'), true);
  assert.deepEqual(c.asis, { f1: 'si' });
  assert.match(a.tarjetaCharla(c), /Vamos.*No podemos/);
});

const { editarCharla } = await import('../../actividades.js');

function individual(g, datos = {}) {
  return {
    ...leer({
      modo: g, h_tema: 'Confianza', m_tema: 'Amistad',
      h_dia: dia(4), m_dia: dia(6), h_hora: '20:00', m_hora: '19:30',
      h_casa: 'f1', m_casa: '_', m_lugar: 'Salón', ...datos,
    }),
    id: 'solo-' + g, familia: 'f1', asis: {},
  };
}
test('Nueva charla ofrece exactamente cuatro tipos y cada uno publica una sola sesión', () => {
  const html = a.formCharla();
  const selector = html.match(/<select name="modo">([\s\S]*?)<\/select>/)[1];
  const tipos = [...selector.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)];
  assert.deepEqual(tipos.map((m) => m[2]), ['Hombres', 'Mujeres', 'Todos juntos', 'Jóvenes']);
  assert.doesNotMatch(html, /por separado|Solo hombres|Solo mujeres|sx-ayuda/i);
  assert.match(selector, /value="h" selected/);
  for (const [, modo] of tipos) {
    const c = leer({ modo, titulo: 'Charla', u_da: 'Adulto', h_tema: 'Uno', m_tema: 'Dos',
      h_dia: dia(1), m_dia: dia(2) });
    assert.equal(a.errorCharla(c), null);
    assert.deepEqual(c.ses.map((s) => s.g), [{ h: 'h', m: 'm', jun: 't', jov: 'j' }[modo]]);
    assert.doesNotMatch(a.formCharla(c), /<option value="sep"|por separado/i);
  }
  for (const modo of ['sep', '', 'otro']) {
    assert.equal(a.errorCharla(leer({ modo, h_tema: 'Uno', m_tema: 'Dos' }))[0], 'modo');
  }
});
test('Una convocatoria doble anterior conserva sus dos sesiones sin ofrecer otro tipo de alta', () => {
  const doble = { ...dosDias(), familia: 'f1' };
  S.fam = 'f1';
  for (const vista of charlasPorDia(doble))
    assert.match(a.tarjetaCharla(vista), /Editar ambas.*Borrar ambas/);
  assert.doesNotMatch(a.formCharla(doble), /<select name="modo"|por separado/i);
  assert.match(a.formCharla(doble), /name="h_tema".*name="m_tema"/);
  assert.equal(editarCharla(doble, individual('m')), false);
  assert.equal(editarCharla(doble, leer({ modo: 'jun', titulo: 'Cambio' })), false);
  assert.equal(doble.ses.length, 2);
});

for (const [g, otro, grupo, tema, ajeno, dias] of [
  ['h', 'm', 'Hombres', 'Confianza', 'Amistad', 4],
  ['m', 'h', 'Mujeres', 'Amistad', 'Confianza', 6],
]) {
  test(grupo + ' puede publicar sin los datos del otro grupo y editarlos por separado', () => {
    const c = individual(g);
    S.fam = 'f1';
    S.data.charlas = [c];
    assert.equal(a.errorCharla(c), null);
    assert.deepEqual(c.ses.map((x) => x.g), [g]);
    assert.equal(c.dia, dia(dias));
    assert.equal(c.titulo, tema);
    assert.ok(!JSON.stringify(c).includes(ajeno));
    const sinOtroGrupo = individual(g, { [otro + '_tema']: '', [otro + '_dia']: '' });
    assert.deepEqual(sinOtroGrupo, c);
    for (const campo of [g + '_tema', g + '_dia'])
      assert.equal(a.errorCharla(individual(g, { [campo]: ' ' }))[0], campo);
    const form = a.formCharla(c);
    assert.ok(form.includes('name="modo" value="' + g + '"'));
    assert.ok(form.includes('name="' + g + '_tema"'));
    assert.ok(!form.includes('name="' + otro + '_'));
    const vista = a.tarjetaCharla(c);
    assert.match(vista, />Editar<.*>Borrar</);
    assert.ok(!vista.includes('data-k="' + otro + '"'));
    assert.ok(a.textoCharla(c).startsWith('Charla de ' + grupo.toLowerCase() + ' · ' + tema));
    assert.ok(!a.textoCharla(c).includes(ajeno));
    assert.deepEqual(Object.keys(agenda.eventosAgenda()), [c.dia]);
    assert.deepEqual(a.pendientesCharlas().map((p) => p.t), [grupo + ' · ¿Vas a la charla?']);
    assert.equal(responderCharla(c, 'f1', otro, c.dia, 'si'), false);
    assert.ok(responderCharla(c, 'f1', g, c.dia, 'si'));
    assert.deepEqual(a.pendientesCharlas(), []);
    assert.deepEqual(c.asis, { f1: { [g]: 'si' } });
    const copia = structuredClone(c);
    assert.equal(editarCharla(c, individual(otro)), false);
    assert.equal(editarCharla(c, dosDias()), false);
    assert.deepEqual(c, copia);
    assert.ok(editarCharla(c, individual(g, { [g + '_dia']: dia(7) })));
    assert.equal(c.dia, dia(7));
    assert.deepEqual(c.asis, copia.asis);
  });
}
test('La otra charla puede añadirse más tarde, incluso para el mismo día, sin unir respuestas', () => {
  const m = individual('m');
  S.fam = 'f1';
  S.data.charlas = [m];
  assert.ok(responderCharla(m, 'f1', 'm', m.dia, 'no'));
  const original = structuredClone(m);
  const h = individual('h', { h_dia: m.dia });
  S.data.charlas.push(h);
  assert.deepEqual(agenda.eventosAgenda()[m.dia].map((e) => e.x.id), [m.id, h.id]);
  assert.deepEqual(a.pendientesCharlas().map((p) => p.det[1]), [h.id]);
  assert.ok(responderCharla(h, 'f1', 'h', h.dia, 'si'));
  assert.ok(editarCharla(h, individual('h', { h_tema: 'Nuevo tema' })));
  assert.deepEqual(m, original);
  assert.deepEqual(h.asis, { f1: { h: 'si' } });
  assert.deepEqual(a.pendientesCharlas(), []);
});
