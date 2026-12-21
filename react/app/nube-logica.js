// Copia de la lógica del servidor (cambios.mjs) para Firebase: se ejecuta en el
// dispositivo. Las fichas ya no se cifran con la llave del servidor: cada ficha
// es un documento privado que solo leen su familia y Administración.
import { activa, condCole, plzCole, repartoCole } from '../../reparto.js';
export function exige(ok, status = 403, mensaje = 'Operación no permitida.') {
  if (!ok) throw Object.assign(Error(mensaje), { status, aviso: mensaje, publico: mensaje });
}
const utf = new TextEncoder();
export function base64(o) {
  const a = new Uint8Array(o.buffer || o, o.byteOffset || 0, o.byteLength);
  let s = '';
  for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(s);
}
export async function hmac(secreto, texto) {
  const k = await crypto.subtle.importKey('raw', utf.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64(await crypto.subtle.sign('HMAC', k, utf.encode(texto)));
}
function familia(id) {
  exige(typeof id === 'string' && /^[a-z0-9_-]{1,100}$/i.test(id) && !['constructor', 'prototype', '__proto__'].includes(id));
  return 'F/' + id;
}
const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const id = (x) =>
  typeof x === 'string' &&
  /^[a-zA-Z0-9_-]{1,90}$/.test(x) &&
  !Object.hasOwn(Object.prototype, x) &&
  x !== 'prototype';
const numero = (x, max = 100) => Number.isInteger(x) && x >= 0 && x <= max;
const sin = (o, ks) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !ks.includes(k)));
const solo = (x, y, ...ks) => exige(igual(sin(x, ks), sin(y, ks)));
const entrada = (x, ks) => exige(obj(x) && Object.keys(x).every((k) => ks.includes(k)));
const fecha = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const grupo = ['tablon', 'planes', 'charlas', 'encuestas', 'turnosOr', 'intenciones'];
const texto = (x) => typeof x === 'string' && x.length <= 4000;
function limite(x, prof = 0) {
  exige(prof < 18);
  if (typeof x === 'string') exige(x.length <= 100000);
  if (typeof x === 'number') exige(Number.isFinite(x));
  if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      exige(!['__proto__', 'constructor', 'prototype'].includes(k) && k.length < 160);
      limite(v, prof + 1);
    }
}
export function validar(d) {
  exige(
    obj(d) && Array.isArray(d.familias) && d.familias.every((f) => id(f.id) && texto(f.nombre)),
  );
  exige(new Set(d.familias.map((f) => f.id)).size === d.familias.length);
  exige(!['token', 'admin', 'suscripciones', 'acceso', 'permisos'].some((k) => k in d));
  for (const k of grupo) if (k in d) exige(Array.isArray(d[k]));
  limite(d);
}
function propia(x = {}, y = {}, me, regla) {
  exige(obj(x) && obj(y));
  solo(x, y, me);
  if (!igual(x[me], y[me]) && me in y) exige(regla(y[me]));
}
function lista(x = [], y = [], regla) {
  exige(Array.isArray(x) && Array.isArray(y));
  exige(
    new Set(y).size === y.length &&
      igual(
        x.filter((f) => !regla(f)),
        y.filter((f) => !regla(f)),
      ),
  );
}
function cambios(x = {}, y = {}, fn) {
  exige(obj(x) && obj(y));
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (igual(x[k], y[k])) continue;
    exige(/^[a-z0-9:_.-]{1,50}$/i.test(k));
    fn(x[k], y[k], k);
  }
}
function colegio(x, y, me, dev) {
  exige(x?.on && y?.on);
  solo(x, y, 'cond', 'plz', 'exc', 'nova', 'mov', 'u', 'lib', 'solicitudes');
  if (!igual(x.u, y.u)) {
    entrada(y.u, ['f', 'dev', 't']);
    exige(y.u.f === me && y.u.dev === dev && Number.isSafeInteger(y.u.t));
  }
  propia(x.plz, y.plz, me, (v) => numero(v, 8));
  const yo = (f) => f === me,
    hijo = (k) => typeof k === 'string' && k.startsWith(me + '.') && id(k.slice(me.length + 1));
  cambios(x.cond, y.cond, (a, b, k) => {
    exige(/^[0-6][lr]$/.test(k));
    lista(a, b, yo);
  });
  cambios(x.exc, y.exc, (a = {}, b = {}, k) => {
    exige(/^\d{4}-\d\d-\d\d[lr]$/.test(k));
    entrada(b, ['si', 'no']);
    solo(a, b, 'si', 'no');
    lista(a.si, b.si, yo);
    lista(a.no, b.no, yo);
  });
  cambios(x.nova, y.nova, (a, b, k) => {
    exige(/^\d{4}-\d\d-\d\d[lr]$/.test(k));
    lista(a, b, hijo);
  });
  cambios(x.mov, y.mov, (a, b, k) => {
    exige(/^\d{4}-\d\d-\d\d[lr]$/.test(k));
    cambios(a, b, (_, f, n) => exige(hijo(n) && (f === undefined || id(f))));
  });
  if (!igual(x.lib, y.lib)) {
    const ajenas = (l) => l.filter((s) => s.fam !== me);
    exige(igual(ajenas(x.lib || []), ajenas(y.lib || [])));
    for (const z of y.lib.filter((s) => s.fam === me)) {
      entrada(z, ['d', 'h', 't', 'fam']);
      exige(fecha(z.d) && z.h === z.d && z.t === 'Sin colegio');
    }
  }
}
// Cada familia solo recibe sus solicitudes enviadas o recibidas. Para el resto
// basta el número de asientos reservados en cada trayecto.
function proyectarViajes(r, me) {
  const mis = {}, ocupadas = {};
  for (const [viaje, fila] of Object.entries(r.cole.solicitudes || {})) {
    for (const [n, p] of Object.entries(fila)) {
      if (n.startsWith(me + '.') || p.para === me) (mis[viaje] ??= {})[n] = p;
      else if (p.estado === 'aceptada' && r.familias.some((f) => f.id === p.para)) {
        const cuenta = (ocupadas[viaje] ??= {});
        const origen = n.split('.')[0];
        cuenta[origen] = (cuenta[origen] || 0) - 1;
        cuenta[p.para] = (cuenta[p.para] || 0) + 1;
      }
    }
  }
  r.cole.solicitudes = mis;
  r.reservasCole = ocupadas;
}

const reloj = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function tramo(c, key, ahora) {
  exige(/^\d{4}-\d\d-\d\d[lr]$/.test(key));
  const k = key.slice(0, 10), s = key[10], d = new Date(k + 'T12:00Z');
  exige(Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === k);
  const dw = d.getUTCDay(), ida = s === 'l';
  const hora = c.h?.[dw]?.[ida ? 0 : 1] || (ida ? '08:45' : '17:00');
  return {
    k, s, dw, pasado: k + ' ' + hora < ahora,
    lectivo: dw > 0 && dw < 6 && !c.lib?.some((l) => k >= l.d && k <= (l.h || l.d)),
  };
}

function viajes(d, antes, n, me) {
  const c = n.cole, peticiones = structuredClone(d.cole.solicitudes || {});
  const ahora = reloj.format(new Date());
  const fams = n.familias.map((f) => f.id);
  const centros = c.coles?.length ? c.coles.map((x) => x.id) : ['a','o'];
  const alumnos = fams.flatMap((f) =>
    (f === me ? n.fichas?.[me]?.m || [] : antes.cuadrante[f] || [])
      .filter((x) => x.r === 'h' && x.id && centros.includes(x.c))
      .map((x) => ({ k: f + '.' + x.id, f, c: x.c })));
  const nuevas = [];
  const hijos = new Map(alumnos.map((x) => [x.k, x]));
  // Se aplican solo las diferencias de la vista privada al documento completo.
  cambios(antes.cole.solicitudes, c.solicitudes, (a = {}, b = {}, key) => {
    const t = tramo(c, key, ahora);
    exige(!t.pasado, 409, 'El trayecto ya ha pasado.');
    const fila = peticiones[key] ??= {};
    cambios(a, b, (previa, p, k) => {
      exige(igual(fila[k], previa));
      const titular = k.startsWith(me + '.');
      if (p === undefined) {
        exige(titular);
        delete fila[k];
        return;
      }
      entrada(p, ['id', 'para', 'estado']);
      exige(id(p.id) && id(p.para));
      if (p.estado === 'pendiente') {
        exige(titular && !activa(previa) && previa?.id !== p.id);
        exige(hijos.has(k) && p.para !== me && fams.includes(p.para));
        exige(t.lectivo && !c.nova?.[key]?.includes(k));
        nuevas.push([key, t, p.para]);
      } else {
        exige(previa?.para === me && p.para === me && p.id === previa.id);
        exige((previa.estado === 'pendiente' && ['aceptada','rechazada'].includes(p.estado)) ||
          (previa.estado === 'aceptada' && p.estado === 'cancelada'));
        if (p.estado === 'aceptada') exige(t.lectivo && hijos.has(k));
      }
      fila[k] = p;
    });
    if (!Object.keys(fila).length) delete peticiones[key];
  });
  const completo = { ...c, solicitudes: peticiones };
  for (const [key,t,para] of nuevas) {
    const v = repartoCole(completo, alumnos, fams, t.k, t.s, t.dw);
    exige(v.libres[para] > 0, 409, 'Esa familia ya no tiene plazas libres para este trayecto.');
  }
  for (const [key, fila] of Object.entries(peticiones)) {
    const t = tramo(c, key, ahora);
    if (t.pasado) continue;
    const afectados = new Set();
    for (const [k,p] of Object.entries(fila)) {
      if (!activa(p)) continue;
      if (!t.lectivo && tramo(antes.cole, key, ahora).lectivo)
        exige(false, 409, 'Hay solicitudes para ese día. Revisadlas antes de marcarlo sin colegio.');
      if (p.para !== me && !k.startsWith(me + '.')) continue;
      const hijo = hijos.get(k);
      const anterior = antes.fichas?.[me]?.m.find((x) => me + '.' + x.id === k);
      exige(hijo && (!anterior || anterior.c === hijo.c) && !c.nova?.[key]?.includes(k),
        409, 'Antes de cambiar la ficha o la asistencia, cancela la solicitud de ese trayecto.');
      if (p.estado === 'aceptada' && fams.includes(p.para)) afectados.add(p.para);
    }
    if (!afectados.size) continue;
    const v = repartoCole(completo, alumnos, fams, t.k, t.s, t.dw);
    for (const f of afectados)
      exige(v.ofrece[f] && v.propias[f] + v.reservadas[f] <= v.cap[f],
        409, 'No hay plazas suficientes. Revisa las solicitudes y las plazas del coche.');
  }
  return completo;
}

const camposPlan = [
  'titulo',
  'que',
  'donde',
  'inicio',
  'fin',
  'adulto',
  'llevar',
  'edadMin',
  'edadMax',
  'plazas',
];
const camposCharla = ['dia', 'modo', 'titulo', 'ses'];
function sesion(s) {
  entrada(s, ['g', 'hora', 'casa', 'lugar', 'da', 'tema', 'dia']);
  if ('dia' in s) {
    exige(fecha(s.dia));
    const t = Date.parse(s.dia + 'T12:00:00Z');
    exige(Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s.dia);
  }
  exige(
    ['h', 'm', 't', 'j'].includes(s.g) &&
      /^\d\d:\d\d$/.test(s.hora) &&
      Object.values(s).every(texto),
  );
}
function contenidos(k, y, familias) {
  if (k === 'charlas') {
    exige(
      fecha(y.dia) &&
        ['sep', 'jun', 'jov'].includes(y.modo) &&
        texto(y.titulo) &&
        Array.isArray(y.ses) &&
        y.ses.length >= 1 &&
        y.ses.length <= 2,
    );
    for (const s of y.ses) {
      sesion(s);
      // Quien convoca puede elegir la casa de cualquier familia del grupo.
      if (s.casa) exige(!s.lugar && familias.some((f) => f.id === s.casa));
    }
    if (y.ses.some((s) => 'dia' in s)) {
      exige(
        y.modo === 'sep' &&
          y.ses.map((s) => s.g).sort().join('') === 'hm' &&
          y.ses.every((s) => fecha(s.dia)) &&
          y.dia === y.ses.map((s) => s.dia).sort()[0],
      );
    }
  }
  if (k === 'planes') {
    exige(texto(y.titulo) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(y.inicio));
    for (const z of camposPlan)
      exige(y[z] == null || texto(y[z]) || numero(y[z], 150) || typeof y[z] === 'boolean');
  }
}
function nueva(k, y, me, dev, familias) {
  const base = ['id', 'familia', 'autor', 'fecha'];
  exige(
    id(y.id) &&
      y.autor === dev &&
      (y.familia === me || (k === 'intenciones' && y.familia === null)) &&
      Number.isSafeInteger(y.fecha) &&
      Math.abs(Date.now() - y.fecha) < 86400000,
  );
  if (k === 'encuestas') {
    entrada(y, [...base, 'preg', 'ops', 'votos', 'cerrada']);
    exige(
      texto(y.preg) &&
        Array.isArray(y.ops) &&
        y.ops.length >= 2 &&
        y.ops.length <= 8 &&
        y.ops.every(texto) &&
        igual(y.votos, {}) &&
        y.cerrada === false,
    );
  } else if (k === 'intenciones') {
    entrada(y, [...base, 'texto', 'rezan', 'cumplida', 'cadena']);
    exige(texto(y.texto) && igual(y.rezan, []) && y.cumplida === false);
    if (y.cadena) {
      entrada(y.cadena, ['desde', 'dias', 'turnos']);
      exige(fecha(y.cadena.desde) && numero(y.cadena.dias, 30) && igual(y.cadena.turnos, {}));
    }
  } else if (k === 'planes') {
    entrada(y, [...base, ...camposPlan, 'apuntados', 'coches']);
    propia({}, y.apuntados, me, (n) => numero(n, 8));
    exige(igual(y.coches, {}));
  } else if (k === 'charlas') {
    entrada(y, [...base, ...camposCharla, 'asis']);
    exige(igual(y.asis, {}));
  } else if (k === 'turnosOr') {
    entrada(y, [
      ...base,
      'titulo',
      'lugar',
      'intencion',
      'tipo',
      'dia',
      'desde',
      'hasta',
      'tramo',
      'rep',
      'd0',
      'n',
      'huecos',
    ]);
    exige(texto(y.titulo) && texto(y.intencion) && texto(y.lugar) && igual(y.huecos, {}));
    exige(
      y.tipo === 'dias'
        ? fecha(y.d0) && numero(y.n, 30) && y.n > 0
        : y.tipo === 'horas' &&
            fecha(y.dia) &&
            /^\d\d:\d\d$/.test(y.desde) &&
            /^\d\d:\d\d$/.test(y.hasta) &&
            numero(y.tramo, 1440) &&
            y.tramo >= 5 &&
            typeof y.rep === 'boolean',
    );
  } else exige(false);
  contenidos(k, y, familias);
}
function modifica(k, x, y, me, mia, familias) {
  const yo = (f) => f === me;
  const anotar = (a, b) => lista(a, b, yo);
  if (k === 'tablon') {
    solo(x, y, 'asis', 'tareas');
    propia(x.asis, y.asis, me, (v) => {
      entrada(v, ['no', 'a', 'n']);
      return igual(v, { no: true }) || (numero(v.a) && numero(v.n));
    });
    if (!igual(x.tareas, y.tareas)) {
      exige(Array.isArray(y.tareas) && x.tareas?.length === y.tareas.length);
      y.tareas.forEach((v, i) => {
        const u = x.tareas[i];
        solo(u, v, 'f');
        exige(u.f === v.f || ((!u.f || u.f === me) && (v.f === null || v.f === me)));
      });
    }
  } else if (k === 'encuestas') {
    solo(x, y, 'votos', ...(mia ? ['cerrada', 'mod'] : []));
    if (!igual(x.votos, y.votos)) exige(!x.cerrada);
    propia(x.votos, y.votos, me, (n) => numero(n, x.ops.length - 1));
    if (y.cerrada !== x.cerrada) exige(typeof y.cerrada === 'boolean');
  } else if (k === 'planes') {
    solo(x, y, 'apuntados', 'nov', 'coches', ...(mia ? [...camposPlan, 'mod'] : []));
    propia(x.apuntados, y.apuntados, me, (n) => numero(n, 8));
    propia(x.nov, y.nov, me, (v) => v === true);
    propia(x.coches, y.coches, me, (n) => numero(n, 10));
    if (mia) contenidos(k, y, familias);
  } else if (k === 'turnosOr') {
    solo(x, y, 'huecos');
    cambios(x.huecos, y.huecos, anotar);
  } else if (k === 'intenciones') {
    solo(x, y, 'rezan', 'cadena', ...(mia ? ['cumplida'] : []));
    anotar(x.rezan, y.rezan);
    if (!igual(x.cadena, y.cadena)) {
      exige(obj(x.cadena) && obj(y.cadena));
      solo(x.cadena, y.cadena, 'turnos');
      cambios(x.cadena.turnos, y.cadena.turnos, anotar);
    }
    if (x.cumplida !== y.cumplida) exige(typeof y.cumplida === 'boolean');
  } else if (k === 'charlas') {
    solo(x, y, 'asis', 'mod', 'ses', ...(mia ? camposCharla : []));
    propia(x.asis, y.asis, me, (v) => {
      const respuesta = (r) => r === 'si' || r === 'no';
      // Compatibilidad con los teléfonos anteriores sin sobrescribir un par de respuestas.
      if (respuesta(v)) return y.modo === 'jov' || !obj(x.asis?.[me]);
      entrada(v, ['h', 'm']);
      return ['sep', 'jun'].includes(y.modo) &&
        Object.keys(v).length > 0 && Object.values(v).every(respuesta);
    });
    if (mia) contenidos(k, y, familias);
    if (!igual(x.ses, y.ses)) {
      exige(Array.isArray(y.ses));
      // Un editor antiguo no debe volver a unir las fechas al guardar un cambio.
      if (y.modo === 'sep' && x.ses.some((s) => s.dia))
        exige(y.ses.every((s) => s.dia));
      // Las demás familias solo pueden ofrecer o retirar su propia casa.
      if (!mia) {
        exige(x.ses.length === y.ses.length);
        y.ses.forEach((b, i) => {
          const a = x.ses[i];
          if (igual(a, b)) return;
          exige(obj(b));
          solo(a, b, 'casa');
          exige(
            (!a.casa && !a.lugar && b.casa === me) ||
            (a.casa === me && b.casa === ''),
          );
        });
      }
    }
  } else exige(false);
  if (x.mod !== y.mod)
    exige(Number.isSafeInteger(y.mod) && Math.abs(y.mod - Date.now()) < 86400000);
}
export async function autor(sello, me, item) {
  return (
    'anon-' +
    (await hmac(sello, 'anon/' + me + '/' + item.id)).replace(/[^a-z0-9]/gi, '').slice(0, 28)
  );
}
// La autorización está dentro de la ficha cifrada y es individual. El grupo
// solo recibe los campos que necesita para la agenda, nunca el identificador
// del menor, su colegio, su papel en la familia o su fecha de nacimiento.
export function cumpleCompartido(m, familia, hoy) {
  if (!['dia', 'edad'].includes(m.compartirCumple) || !fecha(m.f) || !m.n?.trim()) return null;
  const fechaNac = new Date(m.f + 'T12:00Z');
  if (!Number.isFinite(fechaNac.getTime()) || fechaNac.toISOString().slice(0, 10) !== m.f || m.f > hoy) return null;
  const md = m.f.slice(5);
  const evento = { familia, nombre: m.n.trim().split(/\s+/)[0], md };
  if (m.compartirCumple === 'edad' && md === hoy.slice(5)) {
    evento.hoy = hoy;
    evento.edad = Number(hoy.slice(0, 4)) - fechaNac.getUTCFullYear();
  }
  return evento;
}

// ctx: { mia: {m} | null, publicos: { [familia]: { cumples, cuadrante } }, secreto }
export async function visible(d, me, dev, ctx) {
  validaFamilia(d, me);
  const r = {
    familias: d.familias.map(({ id, nombre, boda }) => ({ id, nombre, ...(boda ? { boda } : {}) })),
  };
  for (const k of ['v', 'grupo', 'cole', ...grupo]) if (k in d) r[k] = structuredClone(d[k]);
  if (r.cole?.on || r.cole?.solicitudes) proyectarViajes(r, me);
  if (r.cole?.on) {
    const c = r.cole;
    if (!c.cond) c.cond = condCole(c);
    if (!c.plz) {
      c.plz = {};
      for (const f of d.familias)
        if (JSON.stringify(c.fijo || {}).includes('"' + f.id + '"')) c.plz[f.id] = plzCole(c, f.id);
    }
  }
  r.fichas = {};
  r.cuadrante = {};
  const hoy = reloj.format(new Date()).slice(0, 10);
  if (ctx.mia) r.fichas[me] = { m: ctx.mia.m, c: ctx.mia.c || 'f' };
  for (const f of d.familias) {
    if (f.id === me) continue;
    const p = ctx.publicos?.[f.id];
    if (!p) continue;
    for (const c of p.cumples || []) {
      const evento = { familia: f.id, nombre: c.nombre, md: c.md };
      if (c.anio && c.md === hoy.slice(5)) {
        evento.hoy = hoy;
        evento.edad = Number(hoy.slice(0, 4)) - c.anio;
      }
      (r.cumplesGrupo ??= []).push(evento);
    }
    if (r.cole?.on)
      r.cuadrante[f.id] = (p.cuadrante || []).map(({ id, c }, i) => ({ id, c, r: 'h', n: f.nombre + ' ' + (i + 1) }));
  }
  for (const i of r.intenciones || [])
    if (!i.familia) i.autor = i.autor === (await autor(ctx.secreto, me, i)) ? dev : '';
  return r;
}
// Lo que cada familia publica de su ficha para el resto del grupo.
export function publicoDe(m) {
  const hoy = reloj.format(new Date()).slice(0, 10);
  const cumples = [];
  for (const p of m) {
    const c = cumpleCompartido(p, '', hoy);
    if (c) cumples.push({ nombre: c.nombre, md: c.md, ...(p.compartirCumple === 'edad' ? { anio: Number(p.f.slice(0, 4)) } : {}) });
  }
  const cuadrante = m.filter((s) => s.r === 'h' && s.c && s.id).map(({ id, c }) => ({ id, c }));
  return { cumples, cuadrante };
}
function validaFamilia(d, me) {
  familia(me);
  exige(
    d.familias.some((f) => f.id === me),
    401,
  );
}
export async function aplicar(d, n, me, dev, ctx) {
  validar(n);
  const antes = await visible(d, me, dev, ctx);
  let ficha;
  const out = structuredClone(d);
  solo(antes, n, 'familias', 'fichas', 'cole', ...grupo);
  exige(n.familias.length === antes.familias.length);
  n.familias.forEach((f, i) => {
    const viejo = antes.familias[i];
    if (igual(viejo, f)) return;
    exige(viejo.id === me);
    solo(viejo, f, 'boda');
    if ('boda' in f) {
      exige(/^\d\d-\d\d$/.test(f.boda));
      out.familias[i].boda = f.boda;
    } else delete out.familias[i].boda;
  });
  if (!igual(n.fichas, antes.fichas)) {
    propia(antes.fichas, n.fichas, me, (f) => {
      entrada(f, ['m', 'c']);
      exige(
        Array.isArray(f.m) && f.m.length <= 40 && new Set(f.m.map((t) => t.id)).size === f.m.length,
      );
      for (const t of f.m) {
        entrada(t, ['id', 'n', 'r', 'f', 'c', 'compartirCumple']);
        if ('compartirCumple' in t) {
          exige(['dia', 'edad'].includes(t.compartirCumple) && fecha(t.f) && texto(t.n));
          exige(cumpleCompartido(t, me, reloj.format(new Date()).slice(0, 10)),
            400, 'Revisa el nombre y la fecha del cumpleaños que quieres compartir.');
        }
        exige(
          id(t.id) &&
            texto(t.n) &&
            t.n.length <= 40 &&
            ['p', 'h'].includes(t.r) &&
            (!t.f || fecha(t.f)) &&
            (!t.c || id(t.c)),
        );
      }
      return true;
    });
    ficha = n.fichas?.[me] ? { m: n.fichas[me].m } : null;
  }
  if (!igual(antes.cole, n.cole)) {
    colegio(antes.cole, n.cole, me, dev);
    out.cole = viajes(d, antes, n, me);
  } else if (d.cole?.on && !igual(n.fichas, antes.fichas)) {
    viajes(d, antes, n, me);
  }
  for (const k of grupo) {
    if (igual(antes[k], n[k])) continue;
    const prev = antes[k] || [],
      nuevos = n[k];
    exige(Array.isArray(nuevos) && new Set(nuevos.map((x) => x.id)).size === nuevos.length);
    const byid = new Map(nuevos.map((y) => [y.id, y])),
      actuales = new Set(prev.map((x) => x.id)),
      resultado = [];
    exige(
      igual(
        prev.filter((x) => byid.has(x.id)).map((x) => x.id),
        nuevos.filter((x) => actuales.has(x.id)).map((x) => x.id),
      ),
    );
    for (const [i, x] of prev.entries()) {
      const y = byid.get(x.id),
        real = d[k][i];
      const mia =
        x.familia === me ||
        (k === 'intenciones' && !x.familia && real.autor === (await autor(ctx.secreto, me, x)));
      if (!y) {
        exige(mia && k !== 'tablon');
        continue;
      }
      if (!igual(x, y)) modifica(k, x, y, me, mia, d.familias);
      resultado.push(k === 'intenciones' && !x.familia ? { ...y, autor: real.autor } : y);
    }
    for (const y of nuevos)
      if (!actuales.has(y.id)) {
        nueva(k, y, me, dev, d.familias);
        resultado.push(
          k === 'intenciones' && !y.familia ? { ...y, autor: await autor(ctx.secreto, me, y) } : y,
        );
      }
    out[k] = resultado;
  }
  delete out.fichas;
  delete out.cumplesA;
  return { out, ficha };
}
