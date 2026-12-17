import { IC } from './iconos.js';
import { ADMIN, get } from './almacen.js';
import {
  esc,
  MES,
  DIA,
  parseLocal,
  hoyStr,
  cap,
  fmtDia,
  fmtRel,
  ymd,
} from './utilidades.js';
import { activa, repartoCole, plzCole } from './reparto.js';

export function crearColegio({
  S,
  miembros,
  famNombre,
  DEV,
  FICHAS,
  cambia,
  alerta,
  pinta,
  cerrarDet,
  edad,
}) {
  let NC = null;
  function CO() {
    return (S.data && S.data.cole) || null;
  }
  function coleOn() {
    var c = CO();
    return !!(c && c.on);
  }
  function coles() {
    var c = CO();
    return c && c.coles && c.coles.length
      ? c.coles
      : [
          { id: 'a', n: 'Colegio de chicas' },
          { id: 'o', n: 'Colegio de chicos' },
        ];
  }
  function coleN(id) {
    var x = coles().filter(function (c) {
      return c.id === id;
    })[0];
    return x ? x.n : '';
  }
  function ninos() {
    if (NC) return NC;
    var L = [];
    (S.data.familias || []).forEach(function (f) {
      let orden = 0;
      miembros(f.id).forEach(function (m) {
        if (m.r === 'h' && m.c && m.id && coleN(m.c))
          L.push({ k: f.id + '.' + m.id, n: m.n || '—', f: f.id, c: m.c, orden: ++orden });
      });
    });
    return (NC = L);
  }
  function ninoDe(k) {
    return ninos().filter(function (x) {
      return x.k === k;
    })[0];
  }
  function misNinos() {
    return ninos().filter(function (n) {
      return n.f === S.fam;
    });
  }
  function diaDe(k) {
    return parseLocal(k + 'T00:00');
  }
  function horas(dw) {
    var h = (CO() && CO().h && CO().h[dw]) || [];
    return [h[0] || '08:45', h[1] || '17:00'];
  }
  function hSlot(k, s) {
    return horas(diaDe(k).getDay())[s === 'l' ? 0 : 1];
  }
  function libreDe(k) {
    var dw = diaDe(k).getDay();
    if (dw === 0 || dw === 6) return 'Fin de semana';
    var L = (CO() && CO().lib) || [];
    for (var i = 0; i < L.length; i++) {
      if (k >= L[i].d && k <= (L[i].h || L[i].d))
        return L[i].t || 'Sin colegio';
    }
    return '';
  }
  function libreSuelto(k) {
    return ((CO() && CO().lib) || []).some(function (l) {
      return l.d === k && (l.h || l.d) === k && l.fam;
    });
  }
  function pasado(k, s) {
    var hs = hoyStr();
    if (k < hs) return true;
    if (k > hs) return false;
    var m = hSlot(k, s).split(':'),
      t = new Date();
    return t.getHours() * 60 + t.getMinutes() > +m[0] * 60 + +m[1];
  }
  function lunes(off) {
    var h = new Date(),
      d = h.getDay();
    return new Date(
      h.getFullYear(),
      h.getMonth(),
      h.getDate() + (d === 0 ? 1 : d === 6 ? 2 : 1 - d) + 7 * (off || 0),
    );
  }
  function semanaDesde(b) {
    var L = [];
    for (var i = 0; i < 5; i++)
      L.push(ymd(new Date(b.getFullYear(), b.getMonth(), b.getDate() + i)));
    return L;
  }
  function semanaDe(k) {
    var t = diaDe(k),
      d = t.getDay();
    return semanaDesde(
      new Date(
        t.getFullYear(),
        t.getMonth(),
        t.getDate() + (d === 0 ? -6 : 1 - d),
      ),
    );
  }
  function tituloSemana(W) {
    var a = diaDe(W[0]),
      b = diaDe(W[4]);
    return (
      'Semana del ' +
      a.getDate() +
      (a.getMonth() !== b.getMonth() ? ' de ' + MES[a.getMonth()] : '') +
      ' al ' +
      b.getDate() +
      ' de ' +
      MES[b.getMonth()]
    );
  }
  function diaCole() {
    var h = new Date();
    for (var i = 0; i < 14; i++) {
      var k = ymd(new Date(h.getFullYear(), h.getMonth(), h.getDate() + i));
      if (libreDe(k)) continue;
      if (i === 0) {
        var r = hSlot(k, 'r').split(':');
        if (h.getHours() * 60 + h.getMinutes() > +r[0] * 60 + +r[1] + 30)
          continue;
      }
      return k;
    }
    return null;
  }
  function diaRel(k) {
    var t = diaDe(k),
      r = fmtRel(t);
    return /^(Hoy|Mañana)$/.test(r)
      ? r + ', ' + DIA[t.getDay()] + ' ' + t.getDate()
      : cap(DIA[t.getDay()]) + ' ' + t.getDate() + ' de ' + MES[t.getMonth()];
  }
  function marcaU(d) {
    d.cole.u = { f: S.fam || null, dev: DEV, t: Date.now() };
  }
  function diaSem(k) {
    return DIA[diaDe(k).getDay()];
  }
  /* ----- Planes: Quedadas | Colegio ----- */
  function segPlanes() {
    var sg = S.plSeg || get('plseg') || (misNinos().length ? 'c' : 'q');
    S.plSeg = sg;
    return (
      '<div class="seg seg2" role="tablist"><button role="tab" data-a="plseg" data-v="q" class="' +
      (sg === 'q' ? 'on' : '') +
      '" aria-selected="' +
      (sg === 'q') +
      '">Quedadas</button><button role="tab" data-a="plseg" data-v="c" class="' +
      (sg === 'c' ? 'on' : '') +
      '" aria-selected="' +
      (sg === 'c') +
      '">Colegio</button></div>'
    );
  }

  const seccion = (s) => s === 'l' ? 'Ida' : 'Vuelta';
  const plazas = (p) => p === 1 ? '1 plaza' : p + ' plazas';
  const libres = (p) => p === 1 ? '1 plaza libre' : p + ' plazas libres';
  const familia = (f) => esc(famNombre(f) || 'Familia no disponible');
  const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
  const fechaViaje = (key) => diaRel(key.slice(0, 10)) + ' · ' + seccion(key[10]) +
    ' · ' + hSlot(key.slice(0, 10), key[10]);
  function calculo(key, datos = S.data) {
    const k = key.slice(0, 10);
    return repartoCole(datos.cole, ninos(), datos.familias.map((f) => f.id),
      k, key[10], diaDe(k).getDay(), datos.reservasCole?.[key]);
  }
  function diaElegido(k) {
    S.colDia = k;
    S.colOff = Math.round((diaDe(semanaDe(k)[0]) - lunes(0)) / (7 * 864e5));
  }
  function solicitudes() {
    const lista = [];
    for (const [key, peticiones] of Object.entries(CO()?.solicitudes || {}).sort()) {
      const k = key.slice(0, 10);
      if (libreDe(k) || pasado(k, key[10])) continue;
      for (const [id, p] of Object.entries(peticiones)) {
        const x = ninoDe(id);
        if (x && (x.f === S.fam || S.fam === p.para)) lista.push({ key, x, p });
      }
    }
    return lista;
  }
  const ruta = (key, x) => `data-a="det" data-t="plaza" data-id="${key}" data-d="${esc(x.k)}"`;
  function accion(key, x, op, texto, clase = '', extra = '') {
    const p = CO().solicitudes?.[key]?.[x?.k];
    return `<button type="button" class="via-accion ${clase}" data-a="viaje" data-v="${op}"
      data-d="${key}" data-k="${esc(x?.k || '')}" data-id="${esc(extra)}" data-i="${esc(p?.id || '')}">${texto}</button>`;
  }
  function referencia(x) {
    return famNombre(x.f) + ' · hijo ' + x.orden;
  }
  function pasajero(x) {
    return '<b>' + esc(referencia(x)) + '</b><small>' + esc(coleN(x.c)) + '</small>';
  }
  function recibidas(lista) {
    const recibidas = lista.filter(({ p }) => p.para === S.fam && p.estado === 'pendiente');
    if (!recibidas.length) return '';
    return `<h2 class="lh">Os piden plaza · ${recibidas.length}</h2>` +
      recibidas.map(({ key, x }) => `<article class="card via-peticion">
        <p class="via-fecha">${esc(fechaViaje(key))}</p>
        <div class="via-persona">${pasajero(x)}</div>
        <div class="via-acciones">${calculo(key).libres[S.fam] > 0
          ? accion(key, x, 'aceptada', 'Aceptar', 'principal')
          : '<span class="via-lleno">Sin plazas libres</span>'}
        ${accion(key, x, 'rechazada', 'Rechazar')}</div></article>`).join('');
  }
  function resumen(x, key, v) {
    const p = CO().solicitudes?.[key]?.[x.k];
    if (v.fuera.includes(x.k)) return 'No viaja';
    if (p && !famNombre(p.para)) return 'Familia no disponible · Con vosotros';
    if (p?.estado === 'aceptada') return `<span class="via-ok">Con ${familia(p.para)} · Confirmado</span>`;
    if (p?.estado === 'pendiente') return `<span class="via-espera">Pendiente de ${familia(p.para)}</span> · Con vosotros`;
    if (p?.estado === 'rechazada') return `${familia(p.para)} no puede · Con vosotros`;
    if (p?.estado === 'cancelada') return `${familia(p.para)} ha cancelado · Con vosotros`;
    const antiguo = CO().mov?.[key]?.[x.k];
    if (antiguo && antiguo !== x.f && famNombre(antiguo))
      return `Con vosotros · Antes figuraba ${familia(antiguo)}. Pedid confirmación.`;
    return 'Con vosotros';
  }
  function trayecto(k, s) {
    const key = k + s, v = calculo(key), yo = S.fam, fin = pasado(k, s);
    const propios = misNinos(), pasajeros = v.car[yo].map(ninoDe).filter((x) => x && x.f !== yo);
    const activos = propios.map((x) => {
      const p = CO().solicitudes?.[key]?.[x.k];
      const texto = v.fuera.includes(x.k) ? 'Cambiar' : activa(p) ? 'Ver solicitud' : 'Pedir plaza';
      return `<div class="via-fila"><span class="via-persona"><b>${esc(x.n)}</b><small>${resumen(x,key,v)}</small></span>
        ${fin ? '' : `<button class="via-accion" ${ruta(key,x)} aria-label="${texto} · ${esc(x.n)} · ${seccion(s)}">${texto}</button>`}</div>`;
    }).join('');
    const extras = pasajeros.map((x) =>
      `<div class="via-fila"><span class="via-persona">${pasajero(x)}</span>
        ${fin ? '' : accion(key,x,'cancelada','Cancelar')}</div>`).join('');
    const oferta = v.ofrece[yo], n = v.libres[yo];
    const aviso = !fin && v.reservadas[yo] && v.car[yo].length > v.cap[yo]
      ? '<p class="via-espera">Han cambiado los pasajeros. Revisad las plazas antes de salir.</p>' : '';
    const cambio = v.reservadas[yo] ? '' : accion(key,null,oferta ? 'cerrar' : 'ofrecer',
      oferta ? 'No ofrecer' : 'Ofrecer plazas','discreta');
    const coche = !fin && v.cap[yo] > 0 ? `<div class="via-pie"><span>${IC.coche}
      ${oferta ? n ? libres(n) : 'Sin plazas libres' : 'Sin ofrecer plazas'}</span>
      ${oferta || v.cap[yo] > v.propias[yo] ? cambio : ''}</div>` : '';
    return `<section class="card via-tramo ${fin ? 'pasado' : ''}" id="tramo-${s}">
      <div class="via-cab"><span class="via-sentido" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg></span>
      <h2>${s === 'l' ? 'Ida al colegio' : 'Vuelta a casa'}</h2><b>${esc(hSlot(k,s))}</b></div>
      ${activos}${extras ? `<h3>También en vuestro coche</h3>${extras}` : ''}${aviso}${coche}</section>`;
  }
  function plazasGrupo(k) {
    const ida = calculo(k+'l'), vuelta = calculo(k+'r');
    const celda = (v, f, s) => {
      const n = v.libres[f];
      if (pasado(k,s)) return '<span class="via-cifra" aria-label="Trayecto pasado">—</span>';
      if (!v.cap[f] && CO().plz?.[f] == null) return '<span class="via-cifra" aria-label="Sin indicar">—</span>';
      return `<span class="via-cifra ${n ? 'disponible' : ''}" aria-label="${libres(n)}">${n}</span>`;
    };
    const orden = (f) => f.id === S.fam ? -1 : ida.libres[f.id] || vuelta.libres[f.id] ? 0 : 1;
    const filas = S.data.familias.slice().sort((a,b) => orden(a)-orden(b)).map(({id}) =>
      `<div class="via-cuenta" data-id="${esc(id)}"><span>${id === S.fam ? 'Vuestro coche' : familia(id)}</span>
        ${celda(ida,id,'l')}${celda(vuelta,id,'r')}</div>`).join('');
    return `<section class="card via-plazas" aria-label="Plazas libres de las familias">
      <div class="via-cuenta via-titulo"><h2>Plazas libres</h2><b>Ida</b><b>Vuelta</b></div>
      <div class="via-cuentas">${filas}</div>
      ${S.data.familias.some((f) => !ida.cap[f.id] && CO().plz?.[f.id] == null) ? '<small>— Sin datos o trayecto pasado</small>' : ''}
      </section>`;
  }
  function vColegio() {
    if (S.form === 'colhijos') return formColHijos();
    if (S.form === 'coche') return formCoche();
    const mios = misNinos(), p = plzCole(CO(), S.fam);
    if (!S.colDia || S.colOff == null) diaElegido(diaCole() || ymd(lunes(0)));
    const W = semanaDesde(lunes(S.colOff));
    if (!W.includes(S.colDia)) S.colDia = W.find((k) => !libreDe(k)) || W[0];
    const k = S.colDia, libre = libreDe(k), lista = solicitudes();
    const fechas = W.map((d,i) => {
      const marcado = lista.some((v) => v.key.startsWith(d) && (activa(v.p) || v.x.f === S.fam));
      return `<button data-a="coledia" data-d="${d}" aria-pressed="${k === d}" aria-label="${esc(diaRel(d))}${marcado ? ', con solicitudes' : ''}"
        class="${libreDe(d) ? 'festivo ' : ''}${marcado ? 'marcado' : ''}">
        <span>${dias[i]}</span><b>${diaDe(d).getDate()}</b></button>`;
    }).join('');
    const gestionar = k >= hoyStr() && (!libre || libreSuelto(k)) ?
      `<button class="via-enlace" data-a="cdiaop" data-d="${k}">${libre ? 'Revisar día sin colegio' : 'Marcar día sin colegio'}</button>` : '';
    return `<div class="viajes">
      <div class="via-config"><button data-a="form" data-v="coche">${IC.coche}<span>Mi coche<small>${p ? plazas(p) + ' para niños' : CO().plz?.[S.fam] === 0 ? 'Sin plazas' : 'Indicar plazas'}</small></span></button>
      <button data-a="form" data-v="colhijos">${IC.casa}<span>Mis hijos<small>${mios.length ? 'Editar colegios' : 'Añadir hijos'}</small></span></button></div>
      ${recibidas(lista)}
      <div class="via-semana"><button data-a="csem" data-d="-1" aria-label="Semana anterior">‹</button>
        <span>${esc(tituloSemana(W))}</span><button data-a="csem" data-d="1" aria-label="Semana siguiente">›</button></div>
      <div class="via-dias">${fechas}</div>
      <div class="via-hoy"><b>${esc(diaRel(k))}</b>${S.colOff ? '<button data-a="csem0">Esta semana</button>' : ''}</div>
      ${!libre ? plazasGrupo(k) : ''}
      ${!mios.length ? '<div class="card via-vacio"><b>¿Quién va al colegio?</b><p>Indicad el colegio de cada hijo para poder pedir plaza.</p><button class="btn" data-a="form" data-v="colhijos">Mis hijos</button></div>' : ''}
      ${libre ? `<p class="card via-vacio">${esc(libre)}</p>` : (mios.length || p ? trayecto(k, 'l') + trayecto(k, 'r') : '')}
      ${mios.length && !libre ? '<p class="via-nota">Cada familia lleva a sus hijos. Si pedís plaza, os encargáis vosotros hasta que la otra familia acepte.</p>' : ''}
      ${gestionar}</div>`;
  }
  function vPlaza(d) {
    const key = d.id, x = ninoDe(d.dia), k = key.slice(0,10), s = key[10];
    if (!x || x.f !== S.fam || !coleOn()) return '<p class="card via-vacio">Volved al colegio para revisar este trayecto.</p>';
    const v = calculo(key), p = CO().solicitudes?.[key]?.[x.k];
    let h = `<div class="viajes"><section class="card via-resumen"><p class="via-fecha">${esc(fechaViaje(key))}</p>
      <h2>${esc(x.n)}</h2><p>${esc(coleN(x.c))}</p><p>${resumen(x,key,v)}</p></section>`;
    if (libreDe(k) || pasado(k,s)) return h + '<p class="via-nota">Este trayecto ya no está disponible.</p></div>';
    if (activa(p)) {
      const espera = p.estado === 'pendiente';
      return h + `<p class="via-nota">${espera ? 'La solicitud está pendiente. Hasta que os confirmen, os encargáis vosotros.' : 'La otra familia ha confirmado la plaza para este trayecto.'}</p>
        ${accion(key,x,'retirar',espera ? 'Retirar solicitud' : 'Cancelar plaza','ancha')}</div>`;
    }
    if (v.fuera.includes(x.k)) return h + accion(key,x,'volver','Volver a incluir en el viaje','ancha') + '</div>';
    const destinos = S.data.familias.filter((f) => f.id !== S.fam && v.libres[f.id] > 0);
    h += '<h2 class="lh">Familias con plazas libres</h2>';
    h += destinos.length ? `<div class="card via-destinos">${destinos.map((f) =>
      `<div class="via-fila"><span class="via-persona"><b>${esc(f.nombre)}</b><small>${libres(v.libres[f.id])}</small></span>
        ${accion(key,x,'pedir','Solicitar','principal',f.id)}</div>`).join('')}</div>
      <p class="via-nota">Elegid una familia. Seguiréis a cargo hasta que acepte la solicitud.</p>` :
      '<p class="card via-vacio">Ninguna familia ofrece plazas libres para este trayecto.</p>';
    if (p) h += accion(key,x,'retirar','Descartar respuesta','ancha');
    return h + `<div class="via-ausencia">${accion(key,x,'ausente','No viaja en este trayecto','ancha')}
      ${s === 'l' && !activa(CO().solicitudes?.[k+'r']?.[x.k]) ? accion(key,x,'dia','No viaja en todo el día','ancha') : ''}</div></div>`;
  }

  function formCoche() {
    const c = CO(), me = S.fam, p = plzCole(c, me);
    return `<form class="card fm via-coche" data-f="coche">
      <h2>Mi coche</h2><p class="hint">Contad todas las plazas para niños, incluidas las de vuestros hijos. Dejad cero si no queréis ofrecer plazas.</p>
      <label>Plazas para niños<select name="capacidad">${Array.from({length:9}, (_,i) =>
        `<option value="${i}"${p === i ? ' selected' : ''}>${plazas(i)}</option>`).join('')}</select></label>
      <p class="hint">La tabla de plazas descuenta a vuestros hijos y los viajes confirmados. Solo llevaréis a otro niño si aceptáis la solicitud.</p>
      <div class="acts"><button class="btn" type="submit">Guardar</button>
      <button type="button" data-a="form" data-v="">Cancelar</button></div></form>`;
  }

  let ocupado = false;
  async function guardar(fn, texto, fin) {
    if (ocupado) return false;
    ocupado = true;
    try {
      // No se muestra una confirmación hasta recibir la respuesta del servidor.
      const ok = await cambia((d) => {
        if (!d.cole?.on || fn(d.cole, d) === false) return false;
        marcaU(d);
      }, 'Colegio', true);
      if (ok) {
        fin?.();
        alerta(texto);
      }
      return ok;
    } finally { ocupado = false; }
  }
  function guardarCoche(f) {
    const me = S.fam, p = +f.elements.capacidad.value;
    return guardar((c, d) => {
      c.plz ??= {};
      c.plz[me] = p;
      for (const [key, fila] of Object.entries(c.solicitudes || {})) {
        if (pasado(key.slice(0,10),key[10]) || !Object.values(fila).some((r) => r.para === me && r.estado === 'aceptada')) continue;
        const v = calculo(key, d);
        if (!v.ofrece[me] || v.propias[me] + v.reservadas[me] > p)
          throw Object.assign(Error(), { aviso: 'Hay plazas reservadas. Revisa antes el viaje del ' + fechaViaje(key) + '.' });
      }
    }, 'Coche guardado.', () => {
      if (S.form === 'coche') { S.form = null; pinta(); }
    });
  }
  function cambiarViaje(a) {
    const { d:key, k:id, id:destino, v:op, i:anterior } = a.dataset;
    const k = key.slice(0,10), s = key[10], me = S.fam, x = ninoDe(id);
    const mensajes = {
      pedir: 'Solicitud enviada. Pendiente de confirmación.',
      aceptada: 'Plaza confirmada.', rechazada: 'Solicitud rechazada.',
      cancelada: 'Plaza cancelada.', retirar: 'Volvéis a encargaros vosotros.',
      ausente: 'No viaja en este trayecto.', dia: 'No viaja ese día.', volver: 'Vuelve a viajar con vosotros.',
      ofrecer: 'Ya ofrecéis las plazas libres.', cerrar: 'Ya no ofrecéis plazas en este trayecto.',
    };
    if (!mensajes[op] || pasado(k,s) || libreDe(k)) return alerta('Revisa el día y la hora del viaje.');
    const inicial = S.det;
    const actual = CO().solicitudes?.[key]?.[id];
    if (actual?.estado === 'aceptada' && !confirm('¿Cancelar la plaza de ' + (x.f === me ? x.n : referencia(x)) +
        ' para ' + fechaViaje(key) + '? Su familia vuelve a encargarse del viaje.')) return;
    return guardar((c,d) => {
      const v = calculo(key, d);
      if (op === 'ofrecer' || op === 'cerrar') {
        if (v.reservadas[me] || !v.cap[me]) return false;
        c.exc ??= {};
        const e = c.exc[key] ??= {};
        for (const campo of ['si','no']) e[campo] = (e[campo] || []).filter((f) => f !== me);
        e[op === 'ofrecer' ? 'si' : 'no'].push(me);
        return;
      }
      if (!x || !d.familias.some((f) => f.id === x.f)) return false;
      const p = c.solicitudes?.[key]?.[id];
      if ((p?.id || '') !== anterior || p?.estado !== actual?.estado) return false;
      if (['aceptada','rechazada','cancelada'].includes(op)) {
        if (p?.para !== me || p.estado !== (op === 'cancelada' ? 'aceptada' : 'pendiente')) return false;
        if (op === 'aceptada' && !(v.libres[me] > 0))
          throw Object.assign(Error(), { aviso: 'Ya no quedan plazas libres en este coche.' });
        p.estado = op;
        return;
      }
      if (x.f !== me) return false;
      if (op === 'pedir') {
        if (activa(p) || me === destino || v.fuera.includes(id) || !(v.libres[destino] > 0)) return false;
        c.solicitudes ??= {};
        const fila = c.solicitudes[key] ??= {};
        fila[id] = { id: crypto.randomUUID(), para: destino, estado: 'pendiente' };
        return;
      }
      if (op === 'retirar') {
        if (!p) return false;
        delete c.solicitudes[key][id];
        return;
      }
      const viajes = op === 'dia' ? [k+'l', k+'r'] : [key];
      for (const t of viajes) {
        if (activa(c.solicitudes?.[t]?.[id])) return false;
        c.nova ??= {};
        const lista = (c.nova[t] || []).filter((i) => i !== id);
        if (op !== 'volver') lista.push(id);
        c.nova[t] = lista;
      }
    }, mensajes[op], () => {
      if (inicial?.t === 'plaza' && S.det === inicial) cerrarDet();
    });
  }

  function resumenDia(key) {
    const v = calculo(key);
    const L = misNinos().map((x) => `${esc(x.n)} · ${resumen(x,key,v)}`);
    for (const id of v.car[S.fam] || []) {
      const x = ninoDe(id);
      if (x && x.f !== S.fam) L.push('También lleváis a ' + esc(referencia(x)));
    }
    return L.join('<br>');
  }
  function bloqueColeHoy() {
    if (!coleOn() || ADMIN || !S.fam) return '';
    const k = diaCole();
    if (!k) return '';
    const filas = ['l','r'].map((s) => {
      const x = resumenDia(k+s);
      if (!x || pasado(k,s)) return '';
      return `<span class="chl"><span class="chh">${hSlot(k,s)}</span><span class="cht">${x}</span></span>`;
    }).join('');
    return filas ? `<h2 class="lh">Colegio · ${esc(diaRel(k))}</h2><button class="card colhoy" data-a="cviaje" data-d="${k}">
      ${filas}<span class="chv">Ver los viajes ›</span></button>` : '';
  }
  function pendientesCole(P) {
    if (!coleOn() || !S.fam) return;
    for (const {key, p, x} of solicitudes()) {
      let t = '';
      if (p.para === S.fam && p.estado === 'pendiente') t = 'Solicitud de ' + esc(referencia(x));
      else if (x.f === S.fam && p.estado === 'rechazada') t = familia(p.para) + ' no puede llevar a ' + esc(x.n);
      else if (x.f === S.fam && p.estado === 'cancelada') t = familia(p.para) + ' ha cancelado la plaza de ' + esc(x.n);
      if (t) P.push({ ic: IC.coche, t, s: esc(fechaViaje(key)), cole: [key.slice(0,10), key[10]] });
    }
  }


  function formColHijos() {
    var cifr = S.data.fichas && S.data.fichas[S.fam],
      M = miembros(S.fam);
    if (cifr && !cifr.m && !FICHAS[S.fam])
      return '<div class="card"><p class="hint">Abriendo la ficha…</p></div>';
    var H = M.map(function (x, i) {
      return { x: x, i: i };
    }).filter(function (o) {
      return o.x.r === 'h' && o.x.n;
    });
    if (!H.length)
      return '<div class="card cvac"><p class="k2">Cuadrante del colegio</p><h2>Primero, la ficha</h2><p class="hint">Añadid a vuestros hijos en la ficha de «Mi familia». Se guarda cifrada.</p><div class="acts"><button class="btn" data-a="ir-ficha">Ir a la ficha</button><button data-a="form" data-v="">Cancelar</button></div></div>';
    return (
      '<form class="card fm colh" data-f="colhijos"><p class="k2">Cuadrante del colegio</p><h2>Vuestros hijos</h2>' +
      H.map(function (o) {
        var e = edad(o.x.f);
        return (
          '<label>' +
          esc(o.x.n) +
          (e !== null ? ' · ' + e + ' años' : '') +
          '<select name="c' +
          o.i +
          '"><option value="">No va en el cuadrante</option>' +
          coles()
            .map(function (c) {
              return (
                '<option value="' +
                c.id +
                '"' +
                (o.x.c === c.id ? ' selected' : '') +
                '>' +
                esc(c.n) +
                '</option>'
              );
            })
            .join('') +
          '</select></label>'
        );
      }).join('') +
      '<p class="hint">Las otras familias verán el número de hijo y el colegio. En el coche de otra familia no aparecerá el nombre.</p>' +
      '<div class="acts"><button class="btn" type="submit">Guardar</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
    );
  }
  function hojaElegir(tit, sub, ops) {
    var o = document.createElement('div');
    o.className = 'hoja';
    o.innerHTML =
      '<div class="hojai" role="dialog" aria-label="' +
      esc(tit) +
      '"><p class="hojat">' +
      esc(tit) +
      '</p>' +
      (sub ? '<p class="hint">' + esc(sub) + '</p>' : '') +
      ops
        .map(function (x, i) {
          return (
            '<button class="hojab' +
            (x.c ? ' ' + x.c : '') +
            '" data-h="' +
            i +
            '">' +
            esc(x.t) +
            '</button>'
          );
        })
        .join('') +
      '<button class="hojab no" data-h="x">Cancelar</button></div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) {
      var t = e.target.closest('[data-h]');
      if (e.target === o || (t && t.dataset.h === 'x')) {
        o.remove();
        return;
      }
      if (t) {
        o.remove();
        ops[+t.dataset.h].fn();
      }
    });
  }
  function bloqueColeCfg() {
    var c = CO() || {},
      C = coles(),
      ids = ['a', 'o', 't'];
    var h =
      '<h2 class="lh">Cuadrante del colegio</h2><form class="card fm colcfg" data-f="colecfg"><label class="chk"><input type="checkbox" name="on"' +
      (c.on ? ' checked' : '') +
      '> Usar el cuadrante del colegio</label>' +
      '<p class="hint">Sale en «Planes › Colegio» de la app de las familias. Si el grupo no lo necesita, déjalo sin marcar.</p><div class="ccfg">' +
      ids
        .map(function (id, i) {
          var x = C.filter(function (y) {
            return y.id === id;
          })[0];
          return (
            '<label>Colegio ' +
            (i + 1) +
            (i === 2 ? ' (opcional)' : '') +
            '<input name="c' +
            i +
            '" maxlength="40" value="' +
            esc(x ? x.n : '') +
            '" placeholder="' +
            ['Colegio de chicas', 'Colegio de chicos', 'Otro colegio'][i] +
            '"></label>'
          );
        })
        .join('') +
      '<p class="k3">Horario</p><div class="hor horh"><span></span><span>Entrada</span><span>Salida</span></div>' +
      [1, 2, 3, 4, 5]
        .map(function (d) {
          var hh = horas(d);
          return (
            '<div class="hor"><span>' +
            cap(DIA[d]) +
            '</span><input type="time" name="l' +
            d +
            '" value="' +
            hh[0] +
            '" aria-label="Entrada del ' +
            DIA[d] +
            '"><input type="time" name="r' +
            d +
            '" value="' +
            hh[1] +
            '" aria-label="Salida del ' +
            DIA[d] +
            '"></div>'
          );
        })
        .join('') +
      '</div><button class="btn" type="submit">Guardar</button></form>';
    if (c.on) {
      var L = (c.lib || []).slice().sort(function (a, b) {
        return a.d < b.d ? -1 : 1;
      });
      h +=
        '<h2 class="lh">Días sin colegio</h2><div class="card fm libs">' +
        (L.length
          ? '<div class="list">' +
            L.map(function (l) {
              var a = diaDe(l.d),
                b = diaDe(l.h || l.d);
              return (
                '<div class="row"><span class="t">' +
                esc(l.t || 'Sin colegio') +
                '<small>' +
                (l.d === (l.h || l.d)
                  ? fmtDia(a)
                  : 'Del ' +
                    a.getDate() +
                    ' de ' +
                    MES[a.getMonth()] +
                    ' al ' +
                    b.getDate() +
                    ' de ' +
                    MES[b.getMonth()]) +
                '</small></span><button class="mini danger" data-a="lib-quitar" data-v="' +
                l.d +
                '|' +
                (l.h || l.d) +
                '">Quitar</button></div>'
              );
            }).join('') +
            '</div>'
          : '<p class="hint">Ninguno todavía. Añade vacaciones y fiestas para que no salgan en el cuadrante.</p>') +
        '</div><form class="card fm" data-f="libre"><div class="g2"><label>Desde<input type="date" name="d" required></label><label>Hasta<input type="date" name="h"></label></div>' +
        '<label>Motivo<input name="t" maxlength="40" placeholder="Vacaciones de Navidad"></label><button class="btn" type="submit">Añadir</button></form>';
    }
    return h;
  }
  function reiniciarNinos() {
    NC = null;
  }
  return {
    reiniciarNinos,
    diaDe,
    pendientesCole,
    coleOn,
    bloqueColeHoy,
    segPlanes,
    vColegio,
    coleN,
    coles,
    bloqueColeCfg,
    diaElegido,
    cambiarViaje,
    guardarCoche,
    vPlaza,
    libreSuelto,
    libreDe,
    hojaElegir,
    diaSem,
    marcaU,
  };
}
