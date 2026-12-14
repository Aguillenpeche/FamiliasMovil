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
import { repartoCole, condCole, plzCole } from './reparto.js';

export function crearColegio({
  S,
  miembros,
  famNombre,
  DEV,
  FICHAS,
  cambia,
  alerta,
  conDeshacer,
  edad,
}) {
  /* ---------- colegio: quién lleva y quién recoge ----------
   d.cole = {on, coles:[{id,n}], h:{1:['08:45','17:00'],…,5:[…]},
             fijo:{'2l':{c:[{f,p,k:[niño]}],x:[niño]}},   reparto de todas las semanas (día de la semana + l/r)
             cam:{'2026-12-17r':{…}},                     cambios solo para un día
             lib:[{d,h,t}],                               días sin colegio
             ay:[{id,d,s,k,f,nota,por,autor,fecha,mod}],  peticiones de ayuda
             u:{f,dev,t}}                                 último cambio (para no avisar a quien lo hace)
   Los niños son «familia.id» y sus nombres solo están en las fichas cifradas. */
  var DIAC = ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
    NC = null;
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
  function coleC(id) {
    return coleN(id).replace(
      /^(el\s+)?colegio\s+(de\s+(las\s+|los\s+)?)?/i,
      '',
    );
  }
  function ninos() {
    if (NC) return NC;
    var L = [];
    (S.data.familias || []).forEach(function (f) {
      miembros(f.id).forEach(function (m) {
        if (m.r === 'h' && m.c && m.id && coleN(m.c))
          L.push({ k: f.id + '.' + m.id, n: m.n || '—', f: f.id, c: m.c });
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
  function yLista(L) {
    return L.length < 2
      ? L.join('')
      : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1];
  }
  function nombres(ks) {
    return yLista(
      ks
        .map(function (k) {
          var x = ninoDe(k);
          return x ? x.n : null;
        })
        .filter(Boolean),
    );
  }
  function nombresH(ks) {
    return yLista(
      ks
        .map(function (k) {
          var x = ninoDe(k);
          return x
            ? x.f === S.fam
              ? '<em>' + esc(x.n) + '</em>'
              : esc(x.n)
            : null;
        })
        .filter(Boolean),
    );
  }
  function famCod(id) {
    var F = (S.data.familias || []).map(function (f) {
        return { id: f.id, c: famC(f.id).replace(/\.$/, '') };
      }),
      me = F.filter(function (f) {
        return f.id === id;
      })[0];
    if (!me) return '?';
    if (me.c.length <= 3) return famC(id);
    for (var n = 1; n <= me.c.length; n++) {
      var pre = me.c.slice(0, n).toLowerCase();
      if (
        !F.some(function (f) {
          return f.id !== id && f.c.toLowerCase().indexOf(pre) === 0;
        })
      )
        return me.c.slice(0, n) + '.';
    }
    return me.c;
  }
  function famC(id) {
    return (famNombre(id) || 'Familia').replace(/^Familia\s+/i, '');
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
  function slotDe(k, s) {
    var c = CO() || {};
    return (
      (c.cam && c.cam[k + s]) ||
      (c.fijo && c.fijo[diaDe(k).getDay() + s]) || { c: [], x: [] }
    );
  }
  function esCambio(k, s) {
    var c = CO();
    return !!(c && c.cam && c.cam[k + s]);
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
  function verbo(s, n) {
    return s === 'l' ? (n > 1 ? 'van' : 'va') : n > 1 ? 'vuelven' : 'vuelve';
  }
  function ayudas() {
    return ((CO() && CO().ay) || [])
      .filter(function (a) {
        return a.d >= hoyStr();
      })
      .sort(function (a, b) {
        return a.d + a.s < b.d + b.s ? -1 : 1;
      });
  }

  /* ----- escritura ----- */
  function marcaU(d) {
    d.cole.u = { f: S.fam || null, dev: DEV, t: Date.now() };
  }
  function quitaK(sl, ks) {
    (sl.c || []).forEach(function (c) {
      c.k = (c.k || []).filter(function (x) {
        return ks.indexOf(x) < 0;
      });
    });
    sl.x = (sl.x || []).filter(function (x) {
      return ks.indexOf(x) < 0;
    });
  }
  function editaSlots(d, k, s, solo, op) {
    var c = d.cole;
    if (!c) return false;
    c.fijo = c.fijo || {};
    c.cam = c.cam || {};
    var dw = diaDe(k).getDay(),
      T = [];
    if (solo) {
      if (!c.cam[k + s])
        c.cam[k + s] = JSON.parse(
          JSON.stringify(c.fijo[dw + s] || { c: [], x: [] }),
        );
      T.push(c.cam[k + s]);
    } else {
      if (!c.fijo[dw + s]) c.fijo[dw + s] = { c: [], x: [] };
      T.push(c.fijo[dw + s]);
      if (c.cam[k + s]) T.push(c.cam[k + s]);
    }
    T.forEach(function (sl) {
      sl.c = sl.c || [];
      sl.x = sl.x || [];
      op(sl);
      sl.c = sl.c.filter(function (x) {
        return x.k && x.k.length;
      });
    });
    marcaU(d);
  }
  function famsOrden() {
    return (S.data.familias || []).map(function (f) {
      return f.id;
    });
  }
  function rep(k, s) {
    return repartoCole(CO(), ninos(), famsOrden(), k, s, diaDe(k).getDay());
  }
  function estSlot(k, s) {
    var R = rep(k, s);
    return {
      cars: R.D.map(function (f) {
        return { f: f, p: R.cap[f], k: R.car[f] };
      }),
      va: R.va,
      fu: R.fuera,
      sin: R.sin,
      no: R.no,
      si: R.si,
      h: hSlot(k, s),
    };
  }
  function estadoViaje(E) {
    var tot = ninos().length - E.fu.length;
    if (tot <= 0) return 'nadie-necesita';
    if (!E.sin.length) return 'ok';
    if (E.no.length) return 'cubre';
    if (!E.cars.length) return 'nadie';
    return 'faltan';
  }
  function plzMia() {
    var c = CO();
    return c && c.plz && c.plz[S.fam] ? c.plz[S.fam] : 0;
  }
  function diaSem(k) {
    return DIA[diaDe(k).getDay()];
  }
  function viajeTxt(k, s) {
    return (
      cap(diaSem(k)) +
      ' ' +
      diaDe(k).getDate() +
      ' · ' +
      (s === 'l' ? 'Ida' : 'Vuelta') +
      ' · ' +
      hSlot(k, s)
    );
  }
  function asegCole(d) {
    var c = d.cole;
    if (!c) return null;
    if (!c.cond) {
      c.cond = condCole(c);
    }
    if (!c.plz) {
      c.plz = {};
      (d.familias || []).forEach(function (f) {
        var p = plzCole(c, f.id);
        if (c.fijo && JSON.stringify(c.fijo).indexOf('"' + f.id + '"') >= 0)
          c.plz[f.id] = p;
      });
    }
    c.exc = c.exc || {};
    c.nova = c.nova || {};
    c.mov = c.mov || {};
    marcaU(d);
    return c;
  }
  function exDe(c, key) {
    var e = (c.exc[key] = c.exc[key] || {});
    e.no = e.no || [];
    e.si = e.si || [];
    return e;
  }
  function limpiaEx(c, key) {
    var e = c.exc[key];
    if (e && !e.no.length && !e.si.length) delete c.exc[key];
  }
  function quita(L, x) {
    return (L || []).filter(function (y) {
      return y !== x;
    });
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

  function vColegio() {
    if (S.form === 'colhijos') return formColHijos();
    var N = ninos(),
      cargando =
        S.data.fichas &&
        Object.keys(S.data.fichas).some(function (id) {
          return !FICHAS[id];
        });
    if (!N.length) {
      if (cargando)
        return '<div class="empty"><b>Abriendo el cuadrante…</b></div>';
      return (
        '<section class="card cvac"><p class="k2">Cuadrante del colegio</p><h2>Quién lleva y quién recoge</h2><ol class="pasos">' +
        '<li><b>Añadid a vuestros hijos</b> y a qué colegio van.</li><li>Quien conduzca toca la casilla del viaje y pulsa <b>«Conduzco yo»</b>.</li><li>Los niños los <b>reparte la app</b>. Si un día no podéis, <b>«No puedo»</b>, y otra familia lo cubre.</li></ol>' +
        '<button class="btn" data-a="form" data-v="colhijos">Añadir a vuestros hijos</button></section>'
      );
    }
    if (S.colOff == null) {
      var dc = diaCole();
      S.colOff = dc
        ? Math.round((diaDe(semanaDe(dc)[0]) - lunes(0)) / (7 * 864e5))
        : 0;
    }
    var off = S.colOff || 0,
      W = semanaDesde(lunes(off)),
      h = '';
    h += alertasCubrir(14);
    h +=
      '<div class="semh"><button data-a="csem" data-d="-1" aria-label="Semana anterior">‹</button><span><b>' +
      tituloSemana(W) +
      '</b><small>' +
      (off === 0
        ? 'Esta semana'
        : off === 1
          ? 'La semana que viene'
          : '<a href="#" data-a="csem0">Volver a esta semana</a>') +
      '</small></span><button data-a="csem" data-d="1" aria-label="Semana siguiente">›</button></div>';
    h += miSemana(W);
    if (!get('coltip'))
      h +=
        '<div class="ctip"><span>Toca una casilla para conducir tú o para decir que no puedes. Los niños los reparte la app.</span><button data-a="coltip">Entendido</button></div>';
    h += cuadricula(W);
    h +=
      '<p class="hint chint">Toca una casilla para conducir o avisar de que no podéis. Coral: falta sitio o alguien que conduzca.</p>';
    var mis = misNinos(),
      pz = plzMia();
    h +=
      '<h2 class="lh">Vuestra familia en el cuadrante</h2><div class="list"><a class="row" href="#" data-a="form" data-v="colhijos"><span class="t">' +
      (mis.length
        ? mis
            .map(function (n) {
              return esc(n.n) + ' <i class="dim">' + esc(coleC(n.c)) + '</i>';
            })
            .join(' · ')
        : 'Ninguno de vuestros hijos todavía') +
      '<small>Quién va y a qué colegio</small></span><span class="ch"></span></a>' +
      '<a class="row" href="#" data-a="cplz"><span class="t">Vuestro coche: ' +
      (pz ? pz + ' plazas para niños' : 'sin indicar') +
      '<small>Cuántos niños caben</small></span><span class="ch"></span></a></div>';
    return h;
  }
  function lineaMia(k, s) {
    var E = estSlot(k, s),
      yo = E.cars.filter(function (c) {
        return c.f === S.fam;
      })[0],
      P = [],
      por = {};
    if (yo)
      P.push(
        '<em>' +
          (s === 'l' ? 'Lleváis' : 'Recogéis') +
          ' vosotros</em>' +
          (yo.k.length ? ' a ' + esc(nombres(yo.k)) : ''),
      );
    misNinos().forEach(function (n) {
      var f = E.va[n.k];
      if (f && f !== S.fam) (por[f] = por[f] || []).push(n.k);
    });
    Object.keys(por).forEach(function (f) {
      P.push(
        esc(nombres(por[f])) +
          ' ' +
          verbo(s, por[f].length) +
          ' con ' +
          esc(famNombre(f)),
      );
    });
    var sn = E.sin.filter(function (x) {
        return ninoDe(x).f === S.fam;
      }),
      fu = E.fu.filter(function (x) {
        return ninoDe(x).f === S.fam;
      });
    if (sn.length)
      P.push(
        '<span class="no">' +
          esc(nombres(sn)) +
          (E.no.length
            ? sn.length > 1
              ? ' esperan a que alguien lo cubra'
              : ' espera a que alguien lo cubra'
            : E.cars.length
              ? sn.length > 1
                ? ' aún no tienen sitio'
                : ' aún no tiene sitio'
              : ': nadie conduce todavía') +
          '</span>',
      );
    if (fu.length)
      P.push(
        '<span class="dim">' +
          esc(nombres(fu)) +
          ' no ' +
          (s === 'l'
            ? fu.length > 1
              ? 'van'
              : 'va'
            : fu.length > 1
              ? 'vuelven'
              : 'vuelve') +
          '</span>',
      );
    if (!yo && E.no.indexOf(S.fam) >= 0)
      P.push('<span class="dim">Habéis dicho que no podéis</span>');
    return P.join(' · ');
  }
  function miSemana(W) {
    var hs = hoyStr(),
      filas = '';
    W.forEach(function (k) {
      var t = diaDe(k),
        lb = libreDe(k);
      if (lb) {
        filas +=
          '<div class="msr' +
          (k === hs ? ' hoy' : '') +
          '"><span class="msd"><b>' +
          DIAC[t.getDay()] +
          '</b>' +
          t.getDate() +
          '</span><span class="msl dim">' +
          esc(lb) +
          '</span></div>';
        return;
      }
      var L = ['l', 'r']
        .map(function (s) {
          var x = lineaMia(k, s);
          return x
            ? '<button class="msv' +
                (pasado(k, s) ? ' pas' : '') +
                '" data-a="cviaje" data-d="' +
                k +
                '" data-s="' +
                s +
                '"><span class="ar">' +
                (s === 'l' ? '↑' : '↓') +
                '</span><span>' +
                x +
                '</span></button>'
            : '';
        })
        .join('');
      if (L)
        filas +=
          '<div class="msr' +
          (k === hs ? ' hoy' : '') +
          '"><span class="msd"><b>' +
          DIAC[t.getDay()] +
          '</b>' +
          t.getDate() +
          '</span><span class="msl">' +
          L +
          '</span></div>';
    });
    if (!filas) return '';
    return (
      '<section class="card misem"><p class="k2">Mi semana</p>' +
      filas +
      '</section>'
    );
  }
  function horaComun(W, s) {
    var c = {},
      mx = '',
      n = 0;
    W.forEach(function (k) {
      var x = hSlot(k, s);
      c[x] = (c[x] || 0) + 1;
      if (c[x] > n) {
        n = c[x];
        mx = x;
      }
    });
    return mx;
  }
  function celdaViaje(k, s, hd) {
    var E = estSlot(k, s),
      st = estadoViaje(E),
      h = '';
    if (E.h !== hd) h += '<i class="th">' + E.h + '</i>';
    E.cars.forEach(function (c) {
      h +=
        '<span class="drv' +
        (c.f === S.fam ? ' yo' : '') +
        (E.si.indexOf(c.f) >= 0 ? ' ex' : '') +
        '">' +
        esc(famCod(c.f)) +
        '<small>' +
        c.k.length +
        '/' +
        c.p +
        '</small></span>';
    });
    if (st === 'cubre') h += '<span class="cub">¿Quién lo cubre?</span>';
    else if (st === 'nadie')
      h += '<span class="falta">Falta quien conduzca</span>';
    else if (st === 'faltan')
      h +=
        '<span class="falta">Faltan ' +
        E.sin.length +
        (E.sin.length > 1 ? ' plazas' : ' plaza') +
        '</span>';
    else if (!E.cars.length) h += '<span class="cue">—</span>';
    return (
      '<button class="cel' +
      (pasado(k, s) ? ' pas' : '') +
      '" data-a="cviaje" data-d="' +
      k +
      '" data-s="' +
      s +
      '" aria-label="' +
      (s === 'l' ? 'Ida' : 'Vuelta') +
      ' del ' +
      diaSem(k) +
      ' ' +
      diaDe(k).getDate() +
      '">' +
      h +
      '</button>'
    );
  }
  function cuadricula(W) {
    var hs = hoyStr(),
      hl = horaComun(W, 'l'),
      hr = horaComun(W, 'r');
    var h =
      '<div class="card cuad cuad2"><div class="cuh"><span></span><span>Ida · ' +
      hl +
      '</span><span>Vuelta · ' +
      hr +
      '</span></div>';
    W.forEach(function (k) {
      var t = diaDe(k),
        lb = libreDe(k);
      h +=
        '<div class="cur' +
        (k === hs ? ' hoy' : '') +
        (k < hs ? ' pas' : '') +
        (lb ? ' lib' : '') +
        '"><button class="cud" data-a="cdiaop" data-d="' +
        k +
        '" aria-label="' +
        cap(DIA[t.getDay()]) +
        ' ' +
        t.getDate() +
        '"><b>' +
        DIAC[t.getDay()] +
        '</b>' +
        t.getDate() +
        '</button>' +
        (lb
          ? '<span class="cul">' + esc(lb) + '</span>'
          : celdaViaje(k, 'l', hl) + celdaViaje(k, 'r', hr)) +
        '</div>';
    });
    var cods = (S.data.familias || []).filter(function (f) {
      return famCod(f.id) !== famC(f.id);
    });
    h += '</div>';
    if (cods.length)
      h +=
        '<p class="hint chint">' +
        cods
          .map(function (f) {
            return '<b>' + esc(famCod(f.id)) + '</b> ' + esc(f.nombre);
          })
          .join(' · ') +
        '</p>';
    return h;
  }

  /* ----- avisos de «¿Quién lo cubre?» ----- */
  function porCubrir(dias) {
    var L = [],
      D = diasCole(dias);
    D.forEach(function (k) {
      ['l', 'r'].forEach(function (s) {
        if (pasado(k, s)) return;
        var E = estSlot(k, s);
        if (
          estadoViaje(E) === 'cubre' &&
          E.no.indexOf(S.fam) < 0 &&
          !E.cars.some(function (c) {
            return c.f === S.fam;
          })
        )
          L.push({ k: k, s: s, E: E });
      });
    });
    return L;
  }
  function alertasCubrir(dias) {
    if (!S.fam || ADMIN) return '';
    return porCubrir(dias)
      .map(function (x) {
        var E = x.E;
        return (
          '<section class="card alcub"><p class="k2">Colegio · buscan quien conduzca</p><h2>' +
          esc(yLista(E.no.map(famNombre))) +
          (E.no.length > 1 ? ' no pueden' : ' no puede') +
          ' el ' +
          diaSem(x.k) +
          ' ' +
          diaDe(x.k).getDate() +
          '</h2>' +
          '<p>' +
          (x.s === 'l' ? 'Ida' : 'Vuelta') +
          ' · ' +
          E.h +
          ' · hace falta sitio para ' +
          esc(nombres(E.sin)) +
          '.</p>' +
          '<button class="btn" data-a="ccubro" data-d="' +
          x.k +
          '" data-s="' +
          x.s +
          '">Lo cubro yo</button><p class="foot"><a href="#" data-a="cviaje" data-d="' +
          x.k +
          '" data-s="' +
          x.s +
          '">Ver el viaje</a></p></section>'
        );
      })
      .join('');
  }

  /* ----- hoja de un viaje ----- */
  var HV = null;
  function hojaViaje(k, s, paso) {
    var o = document.querySelector('.hoja.hv');
    if (!o) {
      o = document.createElement('div');
      o.className = 'hoja hv';
      document.body.appendChild(o);
      o.addEventListener('click', function (e) {
        var t = e.target.closest('[data-h]');
        if (e.target === o || (t && t.dataset.h === 'x')) {
          cierraHoja();
          return;
        }
        if (t) {
          e.preventDefault();
          accionHoja(t.dataset.h, t);
        }
      });
    }
    HV = {
      k: k,
      s: s,
      paso: paso || '',
      p: HV && HV.k === k && HV.s === s && HV.p ? HV.p : plzMia() || 4,
    };
    o.innerHTML =
      '<div class="hojai hvi" role="dialog" aria-label="' +
      esc(viajeTxt(k, s)) +
      '">' +
      htmlViaje() +
      '</div>';
  }
  function cierraHoja() {
    var o = document.querySelector('.hoja.hv');
    if (o) o.remove();
    HV = null;
  }
  function htmlViaje() {
    var k = HV.k,
      s = HV.s,
      E = estSlot(k, s),
      st = estadoViaje(E),
      dn = diaSem(k),
      key = k + s,
      dw = diaDe(k).getDay(),
      pas = pasado(k, s);
    var fijo = (condCole(CO())[dw + s] || []).indexOf(S.fam) >= 0,
      enNo = E.no.indexOf(S.fam) >= 0,
      enSi = E.si.indexOf(S.fam) >= 0,
      yo = E.cars.filter(function (c) {
        return c.f === S.fam;
      })[0];
    var h = '<div class="grab"></div><p class="k2">' + viajeTxt(k, s) + '</p>';
    if (
      HV.paso === 'plz' ||
      HV.paso === 'plz-fijo' ||
      HV.paso === 'plz-cubro'
    ) {
      return (
        h +
        '<h2>¿Cuántos niños caben en vuestro coche?</h2><p class="hint">Sin contar al conductor. Se pregunta una sola vez; luego se cambia en «Vuestro coche».</p>' +
        '<div class="step plz"><span>Plazas para niños</span><button type="button" data-h="p-">−</button><b>' +
        HV.p +
        '</b><button type="button" data-h="p+">+</button></div>' +
        '<button class="btn" data-h="' +
        (HV.paso === 'plz'
          ? 'plz-ok'
          : HV.paso === 'plz-fijo'
            ? 'fijo'
            : 'cubro') +
        '">' +
        (HV.paso === 'plz' ? 'Guardar' : 'Guardar y conducir') +
        '</button><button class="hojab no" data-h="x">Cancelar</button>'
      );
    }
    if (HV.paso.indexOf('n:') === 0) return h + htmlNino(HV.paso.slice(2), E);
    if (HV.paso === 'movlista') {
      var T = E.cars
        .reduce(function (a, c) {
          return a.concat(
            c.k.filter(function (x) {
              return c.f === S.fam || ninoDe(x).f === S.fam;
            }),
          );
        }, [])
        .concat(
          E.sin.filter(function (x) {
            return ninoDe(x).f === S.fam;
          }),
        );
      if (E.cars.length < 2)
        return (
          h +
          '<h2>Solo hay un coche</h2><p class="sub">En este viaje solo conduce ' +
          (E.cars[0] && E.cars[0].f === S.fam
            ? 'vuestra familia'
            : esc(famNombre((E.cars[0] || {}).f))) +
          '. Para cambiar a un niño de coche, otra familia tiene que conducir este viaje (con «Conduzco yo» o «Lo cubro yo»).</p><button class="hojab no" data-h="volver">Volver</button>'
        );
      return (
        h +
        '<h2>¿A quién cambiáis de coche?</h2><p class="sub">Vuestros hijos y los niños que lleváis en este viaje.</p>' +
        T.map(function (x) {
          var n = ninoDe(x),
            va = E.va[x];
          return (
            '<button class="hojab" data-h="n:' +
            x +
            '">' +
            esc(n.n) +
            ' <i class="dim">· ' +
            (va
              ? va === S.fam
                ? 'vuestro coche'
                : esc(famNombre(va))
              : 'sin sitio') +
            '</i></button>'
          );
        }).join('') +
        '<button class="hojab no" data-h="volver">Volver</button>'
      );
    }
    var tit = {
      ok: 'Todos tienen sitio',
      faltan:
        'Faltan ' + E.sin.length + (E.sin.length > 1 ? ' plazas' : ' plaza'),
      nadie: 'Falta quien conduzca',
      cubre:
        yLista(E.no.map(famNombre)) +
        (E.no.length > 1 ? ' no pueden' : ' no puede') +
        ' este ' +
        dn,
      'nadie-necesita': 'Ningún niño necesita este viaje',
    }[st];
    h += '<h2>' + esc(tit) + '</h2>';
    if (E.sin.length)
      h +=
        '<p class="sub">' +
        esc(nombres(E.sin)) +
        (E.sin.length > 1
          ? ' todavía no tienen sitio.'
          : ' todavía no tiene sitio.') +
        '</p>';
    E.cars
      .slice()
      .sort(function (a, b) {
        return (b.f === S.fam) - (a.f === S.fam);
      })
      .forEach(function (c) {
        var me = c.f === S.fam;
        h +=
          '<div class="car' +
          (me ? ' yo' : '') +
          '"><div class="carh"><span class="carf">' +
          (me ? 'Vuestro coche' : esc(famNombre(c.f))) +
          (E.si.indexOf(c.f) >= 0
            ? ' <i class="dim">· solo este ' + dn + '</i>'
            : '') +
          '<small class="carp">' +
          c.k.length +
          ' de ' +
          c.p +
          ' plazas</small></span></div>' +
          (c.k.length
            ? chipsViaje(c.k, me)
            : '<p class="hint">Sin niños este viaje.</p>') +
          '</div>';
      });
    if (E.fu.length)
      h +=
        '<div class="sll"><b>No ' +
        (s === 'l' ? 'van' : 'vuelven') +
        ':</b>' +
        chipsViaje(E.fu, false, true) +
        '</div>';
    if (E.sin.length)
      h +=
        '<div class="sll sin"><b>Sin sitio:</b>' +
        chipsViaje(E.sin, false, true) +
        '</div>';
    var tocables = E.cars
      .reduce(function (a, c) {
        return a.concat(
          c.k.filter(function (x) {
            return c.f === S.fam || ninoDe(x).f === S.fam;
          }),
        );
      }, [])
      .concat(
        E.sin.filter(function (x) {
          return ninoDe(x).f === S.fam;
        }),
      );
    if (!pas && tocables.length)
      h +=
        '<button class="hojab" data-h="movlista">Cambiar a un niño de coche</button>';
    if (pas)
      return (
        h +
        '<p class="hint">Este viaje ya pasó.</p><button class="hojab no" data-h="x">Cerrar</button>'
      );
    if (yo && !enSi && fijo) {
      h +=
        '<button class="btn no" data-h="nopuedo">Este ' +
        dn +
        ' no puedo</button><button class="hojab lk" data-h="dejar">Dejar de conducir los ' +
        dn +
        '</button>';
    } else if (enSi) {
      h +=
        '<p class="hint">Lo cubrís vosotros solo este ' +
        dn +
        '.</p><button class="btn no" data-h="quitasi">Al final no podemos</button>';
    } else if (enNo) {
      h +=
        '<p class="hint">Habéis dicho que este ' +
        dn +
        ' no podéis.</p><button class="btn" data-h="sipuedo">Sí podemos este ' +
        dn +
        '</button>';
    } else if (st === 'cubre' || st === 'faltan' || st === 'nadie') {
      h +=
        '<button class="btn" data-h="cubro">Lo cubro yo · este ' +
        dn +
        '</button><button class="hojab lk" data-h="fijo">Conduzco yo · todos los ' +
        dn +
        '</button>';
    } else {
      h +=
        '<button class="btn" data-h="fijo">Conduzco yo · todos los ' +
        dn +
        '</button><button class="hojab lk" data-h="cubro">Solo este ' +
        dn +
        '</button>';
    }
    if (yo)
      h +=
        '<button class="hojab lk" data-h="plz">Vuestro coche: ' +
        (plzMia() || yo.p) +
        ' plazas · Cambiar</button>';
    if (misNinos().length)
      h +=
        '<p class="hint">También podéis tocar el nombre de vuestros hijos si alguno no ' +
        (s === 'l' ? 'va' : 'vuelve') +
        '.</p>';
    return h + '<button class="hojab no" data-h="x">Cerrar</button>';
  }
  function chipsViaje(ks, miCoche, sinTap) {
    return (
      '<div class="nks">' +
      ks
        .map(function (x) {
          var n = ninoDe(x);
          if (!n) return '';
          var mio = n.f === S.fam,
            toca = mio || miCoche;
          return toca
            ? '<button class="nchip' +
                (mio ? ' mio' : '') +
                '" data-h="n:' +
                x +
                '">' +
                esc(n.n) +
                '<i>' +
                esc(coleC(n.c)) +
                '</i></button>'
            : '<span class="nchip">' +
                esc(n.n) +
                '<i>' +
                esc(coleC(n.c)) +
                '</i></span>';
        })
        .join('') +
      '</div>'
    );
  }
  function htmlNino(x, E) {
    var n = ninoDe(x),
      k = HV.k,
      s = HV.s,
      dn = diaSem(k),
      key = k + s,
      mio = n.f === S.fam,
      c = CO() || {},
      fuera = E.fu.indexOf(x) >= 0,
      pin = (c.mov && c.mov[key] && c.mov[key][x]) || '',
      va = E.va[x];
    var h =
      '<h2>' +
      esc(n.n) +
      '</h2><p class="sub">' +
      (fuera
        ? 'Este ' + dn + ' no ' + (s === 'l' ? 'va' : 'vuelve') + '.'
        : va
          ? 'Va en ' +
            (va === S.fam
              ? 'vuestro coche'
              : 'el coche de ' + esc(famNombre(va))) +
            '.'
          : 'Todavía no tiene sitio.') +
      '</p>';
    if (mio) {
      if (fuera)
        h +=
          '<button class="hojab pri" data-h="si:' +
          x +
          '">Sí ' +
          (s === 'l' ? 'va' : 'vuelve') +
          ' este ' +
          dn +
          '</button>';
      else {
        h +=
          '<button class="hojab" data-h="nova:' +
          x +
          '">No ' +
          (s === 'l' ? 'va' : 'vuelve') +
          ' este ' +
          dn +
          '</button><button class="hojab" data-h="novad:' +
          x +
          '">No va al colegio este ' +
          dn +
          '</button>';
      }
    }
    if (!fuera) {
      E.cars.forEach(function (cr) {
        if (cr.f === va) return;
        var hay = cr.k.length < cr.p;
        h +=
          '<button class="hojab' +
          (hay ? '' : ' off') +
          '" data-h="mov:' +
          x +
          ':' +
          cr.f +
          '"' +
          (hay ? '' : ' disabled') +
          '>Que vaya con ' +
          (cr.f === S.fam ? 'vosotros' : esc(famNombre(cr.f))) +
          (hay ? '' : ' (lleno)') +
          '</button>';
      });
      if (pin)
        h +=
          '<button class="hojab" data-h="mov:' +
          x +
          ':">Que la app decida</button>';
    }
    return h + '<button class="hojab no" data-h="volver">Volver</button>';
  }
  function guardaCole(fn, msg) {
    return cambia(function (d) {
      var c = asegCole(d);
      if (!c) return false;
      return fn(c, d);
    }, 'Colegio').then(function (ok) {
      if (ok && msg) alerta(msg);
      if (ok && HV) hojaViaje(HV.k, HV.s, '');
      return ok;
    });
  }
  function accionHoja(a, el) {
    var k = HV.k,
      s = HV.s,
      key = k + s,
      dw = diaDe(k).getDay(),
      dn = diaSem(k),
      me = S.fam;
    if (a === 'volver') {
      hojaViaje(k, s, '');
      return;
    }
    if (a === 'p-' || a === 'p+') {
      HV.p = Math.max(1, Math.min(8, HV.p + (a === 'p+' ? 1 : -1)));
      var o = document.querySelector('.hvi');
      if (o) o.innerHTML = htmlViaje();
      return;
    }
    if (a === 'plz') {
      HV.p = plzMia() || 4;
      HV.paso = 'plz';
      document.querySelector('.hvi').innerHTML = htmlViaje();
      return;
    }
    if (a === 'plz-ok') {
      var p0 = HV.p;
      guardaCole(
        function (c) {
          c.plz[me] = p0;
        },
        'Vuestro coche: ' + p0 + ' plazas.',
      );
      return;
    }
    if (
      (a === 'fijo' || a === 'cubro') &&
      !plzMia() &&
      HV.paso.indexOf('plz') < 0
    ) {
      HV.paso = 'plz-' + a;
      document.querySelector('.hvi').innerHTML = htmlViaje();
      return;
    }
    var pz = HV.paso.indexOf('plz') === 0 ? HV.p : 0;
    if (a === 'fijo')
      return guardaCole(
        function (c) {
          if (pz) c.plz[me] = pz;
          var L = (c.cond[dw + s] = c.cond[dw + s] || []);
          if (L.indexOf(me) < 0) L.push(me);
          var e = exDe(c, key);
          e.no = quita(e.no, me);
          e.si = quita(e.si, me);
          limpiaEx(c, key);
        },
        'Conducís todos los ' + dn + '. Los niños se han repartido solos.',
      );
    if (a === 'cubro')
      return guardaCole(
        function (c) {
          if (pz) c.plz[me] = pz;
          var e = exDe(c, key);
          e.no = quita(e.no, me);
          if (e.si.indexOf(me) < 0) e.si.push(me);
        },
        'Apuntado: conducís este ' + dn + '.',
      );
    if (a === 'nopuedo')
      return guardaCole(function (c) {
        var e = exDe(c, key);
        e.si = quita(e.si, me);
        if (e.no.indexOf(me) < 0) e.no.push(me);
      }, 'Avisamos a las familias para que alguien lo cubra.');
    if (a === 'sipuedo')
      return guardaCole(
        function (c) {
          var e = exDe(c, key);
          e.no = quita(e.no, me);
          limpiaEx(c, key);
        },
        'Perfecto: este ' + dn + ' conducís vosotros.',
      );
    if (a === 'quitasi')
      return guardaCole(function (c) {
        var e = exDe(c, key);
        e.si = quita(e.si, me);
        limpiaEx(c, key);
      }, 'Quitado.');
    if (a === 'dejar') {
      cierraHoja();
      return conDeshacer('Ya no conducís los ' + dn, function (d) {
        var c = asegCole(d);
        if (!c) return false;
        c.cond[dw + s] = quita(c.cond[dw + s], me);
      });
    }
    var m = a.split(':');
    if (m[0] === 'n' || a === 'movlista') {
      HV.paso = a;
      document.querySelector('.hvi').innerHTML = htmlViaje();
      return;
    }
    if (m[0] === 'nova' || m[0] === 'novad' || m[0] === 'si') {
      var x = m[1],
        keys = m[0] === 'novad' ? [k + 'l', k + 'r'] : [key];
      return guardaCole(
        function (c) {
          keys.forEach(function (kk) {
            var L = c.nova[kk] || [];
            L = quita(L, x);
            if (m[0] !== 'si') L.push(x);
            if (L.length) c.nova[kk] = L;
            else delete c.nova[kk];
          });
        },
        m[0] === 'si'
          ? 'Hecho.'
          : 'Hecho: no cuenta para ' +
              (m[0] === 'novad' ? 'ese día' : 'este viaje') +
              '.',
      );
    }
    if (m[0] === 'mov') {
      var x2 = m[1],
        f2 = m[2];
      return guardaCole(
        function (c) {
          var P = c.mov[key] || {};
          if (f2) P[x2] = f2;
          else delete P[x2];
          if (Object.keys(P).length) c.mov[key] = P;
          else delete c.mov[key];
        },
        f2 ? 'Cambiado de coche.' : 'Lo decide la app.',
      );
    }
  }

  /* ----- vuestros hijos en el cuadrante ----- */
  function formColHijos() {
    var cifr = S.data.fichas && S.data.fichas[S.fam],
      M = miembros(S.fam);
    if (cifr && !FICHAS[S.fam])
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
      '<p class="hint">Las demás familias del grupo verán su nombre en el cuadrante. Los nombres viajan cifrados.</p>' +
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
  function diasCole(n) {
    var L = [],
      h = new Date();
    for (var i = 0; L.length < n && i < 40; i++) {
      var k = ymd(new Date(h.getFullYear(), h.getMonth(), h.getDate() + i));
      if (!libreDe(k)) L.push(k);
    }
    return L;
  }

  /* ----- Inicio ----- */
  function bloqueColeHoy() {
    if (!coleOn() || ADMIN || !S.fam) return '';
    var k = diaCole();
    if (!k) return '';
    var L = [];
    ['l', 'r'].forEach(function (s) {
      if (pasado(k, s)) return;
      var x = lineaMia(k, s);
      if (x)
        L.push(
          '<span class="chl"><span class="chh">' +
            hSlot(k, s) +
            '</span><span class="cht">' +
            x +
            '</span></span>',
        );
    });
    var al = alertasCubrir(7);
    if (!L.length) return al;
    var r = fmtRel(diaDe(k)),
      tit =
        r === 'Hoy'
          ? 'Hoy en el colegio'
          : r === 'Mañana'
            ? 'Mañana en el colegio'
            : 'El ' + diaSem(k) + ' en el colegio';
    return (
      al +
      '<h2 class="lh">' +
      tit +
      '</h2><button class="card colhoy" data-a="ircole">' +
      L.join('') +
      '<span class="chv">Ver el cuadrante ›</span></button>'
    );
  }
  function pendientesCole(P) {
    if (!coleOn() || !S.fam) return;
    var k = diaCole();
    if (!k) return;
    ['l', 'r'].forEach(function (s) {
      if (pasado(k, s)) return;
      var E = estSlot(k, s),
        sn = E.sin.filter(function (x) {
          return ninoDe(x).f === S.fam;
        });
      if (sn.length && !E.no.length)
        P.push({
          ic: IC.coche,
          t:
            esc(nombres(sn)) +
            (sn.length > 1 ? ' no tienen sitio' : ' no tiene sitio'),
          s:
            diaRel(k) +
            ' · ' +
            (s === 'l' ? 'Ida' : 'Vuelta') +
            ' · ' +
            hSlot(k, s),
          cole: [k, s],
        });
    });
  }

  /* ----- administración: ajustes del cuadrante ----- */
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
    hojaViaje,
    accionHoja,
    diasCole,
    pasado,
    libreSuelto,
    libreDe,
    hojaElegir,
    diaSem,
    marcaU,
  };
}
