import { IC } from './iconos.js';
import { ADMIN, get } from './almacen.js';
import {
  esc,
  MES,
  DIA,
  hace,
  parseLocal,
  hoyStr,
  p2,
  cap,
  fmtDia,
  ymd,
} from './utilidades.js';

const GRUPO = { h: 'Hombres', m: 'Mujeres', t: 'Todos', j: 'Jóvenes' };

// Las charlas antiguas solo guardaban titulo. Se consultan sin migrar el grupo.
export function temaSesion(c, x) {
  return (c.modo === 'sep' && x.tema) || c.titulo || '';
}
function temasDistintos(c) {
  return (
    c.modo === 'sep' &&
    (c.ses || []).some((s) => temaSesion(c, s) !== temaSesion(c, c.ses[0]))
  );
}
function resumenTemas(c) {
  if (!temasDistintos(c)) return esc(c.titulo);
  return c.ses
    .map((s) => GRUPO[s.g] + ' · ' + esc(temaSesion(c, s)))
    .join('<br>');
}
export function primeraHora(c) {
  return (
    c.ses
      .map((s) => s.hora)
      .filter(Boolean)
      .sort()[0] || ''
  );
}

export function crearActividades({
  S,
  DEV,
  esNuevo,
  famNombre,
  porId,
  tarjetaAviso,
  diaDe,
}) {
  /* ---------- oración ---------- */
  function vOracion() {
    if (ADMIN) return vIntenciones();
    var sg = segOracion();
    return sg + (S.oraSeg === 't' ? vTurnosOr() : vIntenciones());
  }
  function vIntenciones() {
    var L = (S.data.intenciones || []).slice().sort(function (a, b) {
      return (a.cumplida ? 1 : 0) - (b.cumplida ? 1 : 0) || b.fecha - a.fecha;
    });
    var h =
      '<form class="card fm" data-f="intencion"><label>¿Por qué quieres que recemos?<textarea name="texto" rows="3" maxlength="500" required placeholder="Por …"></textarea></label>' +
      '<label class="chk"><input type="checkbox" name="anon"> Sin decir qué familia lo pide</label>' +
      '<label class="chk"><input type="checkbox" name="cadena"> Hacer una cadena de oración por turnos</label>' +
      '<div class="g2 cadopt"><label>Durante<select name="dias"><option value="3">3 días</option><option value="7" selected>7 días</option><option value="9">9 días (novena)</option><option value="14">14 días</option><option value="30">30 días</option></select></label><label>Desde<input type="date" name="desde" value="' +
      hoyStr() +
      '" min="' +
      hoyStr() +
      '"></label></div>' +
      '<button class="btn" type="submit">Pedir oración</button>' +
      '<p class="hint">Lo verán todas las familias del grupo. Sin datos de salud detallados ni nombres completos.</p></form>';
    if (!L.length)
      h +=
        '<div class="empty"><b>Ninguna intención</b><p>Cuando una familia pida oración, aparecerá aquí.</p>' +
        (ADMIN
          ? ''
          : '<button class="btn" data-a="form" data-v="intencion">Pedir oración por algo</button>') +
        '</div>';
    L.forEach(function (i) {
      h += tarjetaIntencion(i);
    });
    return h;
  }
  function tarjetaIntencion(i) {
    var yo = !!S.fam && (i.rezan || []).indexOf(S.fam) >= 0,
      n = (i.rezan || []).length,
      mia = !ADMIN && (i.familia ? i.familia === S.fam : i.autor === DEV);
    var h =
      '<article class="card int' +
      (i.cumplida ? ' cumplida' : '') +
      (esNuevo(i, 'oracion') ? ' nuevo' : '') +
      '">' +
      (i.cumplida
        ? '<span class="okb">' +
          IC.ok +
          '¡Gracias a Dios, se ha cumplido!</span>'
        : '') +
      (i.cadena
        ? '<span class="pinb">' + IC.ora + 'Cadena de oración</span>'
        : '') +
      '<p class="tx">' +
      esc(i.texto) +
      '</p><p class="meta">' +
      (i.familia
        ? esc(famNombre(i.familia) || 'Una familia')
        : 'Una familia del grupo') +
      ' · ' +
      hace(i.fecha) +
      '</p>';
    if (i.cadena) h += bloqueCadena(i);
    else if (!ADMIN)
      h +=
        '<div class="acts"><button class="rezo' +
        (yo ? ' on' : '') +
        '" data-a="rezo" data-id="' +
        i.id +
        '">' +
        IC.ora +
        (yo ? 'Rezo por ello' : 'Rezaré') +
        '</button><span class="cnt">' +
        (n ? (n === 1 ? '1 familia reza' : n + ' familias rezan') : '') +
        '</span></div>';
    if (!ADMIN)
      h +=
        '<div class="acts"><button data-a="share" data-t="int" data-id="' +
        i.id +
        '">' +
        IC.share +
        'Compartir</button></div>';
    if (mia)
      h +=
        '<div class="acts own"><button data-a="cumplida" data-id="' +
        i.id +
        '">' +
        (i.cumplida ? 'Aún no se ha cumplido' : 'Se ha cumplido') +
        '</button><button class="danger" data-a="borrar-int" data-id="' +
        i.id +
        '">Borrar</button></div>';
    if (ADMIN)
      h +=
        '<div class="acts"><button class="danger" data-a="borrar-int" data-id="' +
        i.id +
        '">Borrar</button></div>';
    return h + '</article>';
  }
  function bloqueCadena(i) {
    var c = i.cadena,
      t0 = parseLocal(c.desde + 'T00:00'),
      hoy = hoyStr(),
      h = '<div class="cadena">',
      libres = 0;
    for (var k = 0; k < c.dias; k++) {
      var d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + k),
        key = ymd(d),
        F = (c.turnos && c.turnos[key]) || [],
        mio = S.fam && F.indexOf(S.fam) >= 0;
      if (!F.length) libres++;
      h +=
        '<div class="cd' +
        (key === hoy ? ' hoy' : '') +
        (key < hoy ? ' pasado' : '') +
        '"><span class="cdd">' +
        cap(DIA[d.getDay()]).slice(0, 3) +
        ' ' +
        d.getDate() +
        '</span><span class="cdf">' +
        (F.length
          ? F.map(function (f) {
              return esc(famNombre(f) || 'Familia');
            }).join(', ')
          : '<i>Libre</i>') +
        '</span>' +
        (!ADMIN && S.fam && key >= hoy
          ? '<button data-a="turno" data-id="' +
            i.id +
            '" data-k="' +
            key +
            '" class="' +
            (mio ? 'on' : '') +
            '">' +
            (mio ? 'Rezamos' : 'Me apunto') +
            '</button>'
          : '') +
        '</div>';
    }
    return (
      h +
      '</div><p class="whof">' +
      (libres
        ? libres +
          (libres === 1 ? ' día libre' : ' días libres') +
          ': apúntate al que puedas.'
        : 'Todos los días tienen familia que reza.') +
      '</p>'
    );
  }

  /* ---------- charlas en las casas ----------
   d.charlas=[{id,titulo,dia,modo:'sep'|'jun'|'jov',ses:[{g:'h'|'m'|'t'|'j',tema?,hora,casa,lugar,da}],asis:{fam:'si'|'no'},familia,autor,fecha}] */
  function charlasProx() {
    var hs = hoyStr();
    return (S.data.charlas || [])
      .filter(function (c) {
        return c.dia >= hs;
      })
      .sort(function (a, b) {
        return (a.dia + primeraHora(a)).localeCompare(b.dia + primeraHora(b));
      });
  }
  function lugarSes(x) {
    return x.casa
      ? x.casa === S.fam
        ? 'En vuestra casa'
        : 'En casa de ' + esc(famNombre(x.casa) || 'una familia')
      : x.lugar
        ? esc(x.lugar)
        : '';
  }
  function vCharlas() {
    var h = '',
      ed =
        S.form && S.form.indexOf('charla:') === 0
          ? porId(S.data.charlas, S.form.slice(7))
          : null;
    if (S.form === 'charla' || ed) return formCharla(ed);
    h +=
      '<button class="btn add" data-a="form" data-v="charla">' +
      IC.mas +
      'Nueva charla</button>';
    var P = charlasProx(),
      hs = hoyStr(),
      viejas = (S.data.tablon || []).filter(function (t) {
        return t.tipo === 'charla' && (t.cuando || '').slice(0, 10) >= hs;
      });
    h +=
      '<h2 class="lh">Próximas charlas' +
      (P.length ? ' · ' + P.length : '') +
      '</h2>';
    if (!P.length && !viejas.length)
      h +=
        '<div class="empty"><b>No hay charlas previstas</b><p>Cuando se organice una, saldrá aquí con la casa, la hora y quién la da.</p></div>';
    P.forEach(function (c) {
      h += tarjetaCharla(c);
    });
    viejas.forEach(function (t) {
      h += tarjetaAviso(t);
    });
    h += tablaAnfitriones();
    var pas = (S.data.charlas || [])
      .filter(function (c) {
        return c.dia < hs;
      })
      .sort(function (a, b) {
        return a.dia < b.dia ? 1 : -1;
      })
      .slice(0, 6);
    if (pas.length)
      h +=
        '<h2 class="lh">Últimas charlas</h2><div class="list">' +
        pas
          .map(function (c) {
            var t = diaDe(c.dia);
            return (
              '<button class="row rowb" data-a="det" data-t="charla" data-id="' +
              c.id +
              '"><span class="t">' +
              resumenTemas(c) +
              '<small>' +
              t.getDate() +
              ' ' +
              MES[t.getMonth()] +
              ' · ' +
              c.ses
                .map(function (x) {
                  return (
                    GRUPO[x.g] + (x.casa ? ': ' + esc(famNombre(x.casa)) : '')
                  );
                })
                .join(' · ') +
              '</small></span><span class="ch"></span></button>'
            );
          })
          .join('') +
        '</div>';
    return h;
  }
  function tablaAnfitriones() {
    var F = S.data.familias || [];
    if (!F.length) return '';
    var U = {},
      N = {};
    (S.data.charlas || []).forEach(function (c) {
      c.ses.forEach(function (x) {
        if (!x.casa) return;
        N[x.casa] = (N[x.casa] || 0) + 1;
        if (!U[x.casa] || c.dia > U[x.casa]) U[x.casa] = c.dia;
      });
    });
    var L = F.slice().sort(function (a, b) {
      return (U[a.id] || '') < (U[b.id] || '')
        ? -1
        : (U[a.id] || '') > (U[b.id] || '')
          ? 1
          : (N[a.id] || 0) - (N[b.id] || 0);
    });
    var hs = hoyStr();
    return (
      '<h2 class="lh">Turnos de anfitrión</h2><section class="card anfit"><p class="hint">Ordenadas por la última vez que acogieron una charla: la primera es a la que le tocaría.</p><table><tbody>' +
      L.map(function (f, i) {
        var u = U[f.id],
          t = u ? diaDe(u) : null;
        return (
          '<tr' +
          (i === 0 ? ' class="toca"' : '') +
          (f.id === S.fam ? ' data-yo="1"' : '') +
          '><td class="fn">' +
          esc(f.nombre) +
          (i === 0 ? '<small>Le tocaría</small>' : '') +
          '</td><td class="fd">' +
          (u
            ? (u >= hs ? 'Próxima: ' : '') +
              t.getDate() +
              ' ' +
              MES[t.getMonth()].slice(0, 3) +
              (t.getFullYear() !== new Date().getFullYear()
                ? ' ' + t.getFullYear()
                : '')
            : 'Nunca') +
          '</td><td class="fc">' +
          (N[f.id] || 0) +
          '</td></tr>'
        );
      }).join('') +
      '</tbody></table><p class="hint">La última columna es cuántas veces ha acogido.</p></section>'
    );
  }
  function textoCharla(c) {
    const separados = c.modo === 'sep';
    const cabecera = separados
      ? 'Charlas por separado'
      : 'Charla · ' + c.titulo;
    const sesiones = c.ses.map((s) => {
      const tema = separados ? ' · ' + temaSesion(c, s) : '';
      const sitio = s.casa
        ? ', en casa de ' + famNombre(s.casa)
        : s.lugar
          ? ', ' + s.lugar
          : '';
      return (
        GRUPO[s.g] +
        tema +
        ' · ' +
        s.hora +
        sitio +
        (s.da ? ' · La da ' + s.da : '')
      );
    });
    return [cabecera, cap(fmtDia(diaDe(c.dia))), ...sesiones].join('\n');
  }
  function tarjetaCharla(c) {
    var A = c.asis || {},
      van = Object.keys(A).filter(function (k) {
        return A[k] === 'si' && famNombre(k);
      }),
      nov = Object.keys(A).filter(function (k) {
        return A[k] === 'no' && famNombre(k);
      }),
      yo = A[S.fam],
      pas = c.dia < hoyStr();
    const distintos = temasDistintos(c);
    const fecha = cap(fmtDia(diaDe(c.dia)));
    var h =
      '<article class="card charla' +
      (esNuevo(c, 'charlas') ? ' nuevo' : '') +
      '"><span class="pinb">' +
      IC.charla +
      (c.modo === 'sep'
        ? 'Charlas por separado'
        : c.modo === 'jov'
          ? 'Charla para jóvenes'
          : 'Charla conjunta') +
      '</span><h2>' +
      (distintos ? fecha : esc(c.titulo)) +
      '</h2>' +
      (distintos ? '' : '<p class="when">' + fecha + '</p>') +
      '<div class="sesl">';
    c.ses.forEach(function (x, i) {
      var lg = lugarSes(x),
        mia = x.casa && x.casa === S.fam;
      h +=
        '<div class="ses' +
        (lg ? '' : ' falta') +
        (mia ? ' mia' : '') +
        '"><span class="sg">' +
        GRUPO[x.g] +
        '</span>' +
        (distintos
          ? '<b class="tema-sesion">' + esc(temaSesion(c, x)) + '</b>'
          : '') +
        '<span class="sd"><b>' +
        esc(x.hora || '') +
        '</b>' +
        (lg ? ' · ' + lg : ' · <span class="no">Falta casa</span>') +
        (x.da ? '<small>La da ' + esc(x.da) + '</small>' : '') +
        '</span>';
      if (!ADMIN && S.fam && !pas) {
        if (!x.casa && !x.lugar)
          h +=
            '<button class="mini on" data-a="ch-casa" data-id="' +
            c.id +
            '" data-i="' +
            i +
            '">Acogemos en casa</button>';
        else if (mia)
          h +=
            '<button class="mini" data-a="ch-casa-no" data-id="' +
            c.id +
            '" data-i="' +
            i +
            '">Ya no podemos</button>';
      }
      h += '</div>';
    });
    h +=
      '</div><p class="whof">' +
      (van.length
        ? 'Van ' + van.length + (van.length === 1 ? ' familia' : ' familias')
        : 'Aún no ha confirmado nadie') +
      (nov.length
        ? ' · No pueden: ' +
          nov
            .map(function (k) {
              return esc(famNombre(k));
            })
            .join(', ')
        : '') +
      '</p>';
    if (ADMIN) {
      var sin = (S.data.familias || []).filter(function (f) {
        return !A[f.id];
      });
      if (sin.length && !pas)
        h +=
          '<p class="whof">Sin responder: ' +
          sin
            .map(function (f) {
              return esc(f.nombre);
            })
            .join(', ') +
          '</p>';
    } else if (S.fam && !pas)
      h +=
        '<div class="sino"><button data-a="ch-asis" data-v="si" data-id="' +
        c.id +
        '" class="' +
        (yo === 'si' ? 'on' : '') +
        '">' +
        (yo === 'si' ? IC.ok : '') +
        'Vamos</button><button data-a="ch-asis" data-v="no" data-id="' +
        c.id +
        '" class="' +
        (yo === 'no' ? 'on no' : '') +
        '">No podemos</button></div>';
    if (!ADMIN)
      h +=
        '<div class="acts"><button data-a="share" data-t="charla" data-id="' +
        c.id +
        '">' +
        IC.share +
        'Compartir</button></div>';
    if (ADMIN || (S.fam && c.familia === S.fam))
      h +=
        '<div class="acts own"><button data-a="form" data-v="charla:' +
        c.id +
        '">Editar</button><button class="danger" data-a="ch-borrar" data-id="' +
        c.id +
        '">Borrar</button></div>';
    return h + '</article>';
  }
  function selCasa(pre, x) {
    return (
      '<label>Dónde<select name="' +
      pre +
      '_casa"><option value="">Sin decidir: que se ofrezca una familia</option>' +
      (S.data.familias || [])
        .map(function (f) {
          return (
            '<option value="' +
            f.id +
            '"' +
            (x.casa === f.id ? ' selected' : '') +
            '>En casa de ' +
            esc(f.nombre) +
            '</option>'
          );
        })
        .join('') +
      '<option value="_"' +
      (!x.casa && x.lugar ? ' selected' : '') +
      '>Otro sitio…</option></select></label><label class="lg">¿Dónde?<input name="' +
      pre +
      '_lugar" maxlength="100" value="' +
      esc(x.lugar || '') +
      '" placeholder="Parroquia, salón…"></label>'
    );
  }
  function bloqueSes(pre, tit, x, tema) {
    const unica = pre === 'u';
    const campo = unica ? 'titulo' : pre + '_tema';
    const etiqueta = unica
      ? 'Tema'
      : 'Tema de la charla de ' + tit.toLowerCase();
    return (
      '<fieldset class="sx ' +
      (unica ? 'sx-uni' : 'sx-sep') +
      '"><legend>' +
      tit +
      '</legend><label>Tema<input name="' +
      campo +
      '" aria-label="' +
      etiqueta +
      '" aria-required="true" maxlength="90" value="' +
      esc(tema) +
      '" placeholder="Escribe el tema"></label>' +
      '<div class="g2"><label>Hora<input type="time" name="' +
      pre +
      '_hora" value="' +
      esc(x.hora || '21:00') +
      '"></label><label>La da<input name="' +
      pre +
      '_da" maxlength="60" value="' +
      esc(x.da || '') +
      '" placeholder="Nombre"></label></div>' +
      selCasa(pre, x) +
      '</fieldset>'
    );
  }
  function formCharla(ed) {
    const x = ed || { modo: 'sep', ses: [] };
    const sesiones = x.ses || [];
    const hombres = sesiones.find((s) => s.g === 'h') || {};
    const mujeres = sesiones.find((s) => s.g === 'm') || {};
    const unica = sesiones.find((s) => s.g === 't' || s.g === 'j') || {};
    return (
      '<form class="card fm chf" data-f="charla"><h2>' +
      (ed ? 'Editar charla' : 'Nueva charla') +
      '</h2>' +
      (ed ? '<input type="hidden" name="id" value="' + ed.id + '">' : '') +
      '<label>Cómo es<select name="modo">' +
      [
        ['sep', 'Hombres y mujeres por separado'],
        ['jun', 'Todos juntos'],
        ['jov', 'Para jóvenes'],
      ]
        .map(function (o) {
          return (
            '<option value="' +
            o[0] +
            '"' +
            (x.modo === o[0] ? ' selected' : '') +
            '>' +
            o[1] +
            '</option>'
          );
        })
        .join('') +
      '</select></label>' +
      '<label>Día<input type="date" name="dia" required min="' +
      (ed ? '' : hoyStr()) +
      '" value="' +
      esc(x.dia || '') +
      '"></label>' +
      bloqueSes('h', 'Hombres', hombres, temaSesion(x, hombres)) +
      bloqueSes('m', 'Mujeres', mujeres, temaSesion(x, mujeres)) +
      bloqueSes('u', 'Charla', unica, temasDistintos(x) ? '' : x.titulo) +
      '<p class="hint sx-jov">Las charlas para jóvenes las lleva siempre un adulto: escribe quién la da.</p>' +
      '<p class="hint">Si no está decidida la casa, las familias podrán ofrecerse con «Acogemos en casa».</p>' +
      '<div class="acts"><button class="btn" type="submit">' +
      (ed ? 'Guardar' : 'Publicar') +
      '</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
    );
  }
  function leeCharla(f) {
    var v = function (n) {
        var e = f.elements[n];
        return e ? String(e.value || '').trim() : '';
      },
      modo = v('modo') || 'sep',
      L = [];
    var una = function (pre, g) {
      var c = v(pre + '_casa');
      const sesion = {
        g: g,
        hora: v(pre + '_hora') || '21:00',
        casa: c && c !== '_' ? c : '',
        lugar: c === '_' ? v(pre + '_lugar').slice(0, 100) : '',
        da: v(pre + '_da').slice(0, 60),
      };
      if (modo === 'sep') sesion.tema = v(pre + '_tema').slice(0, 90);
      return sesion;
    };
    if (modo === 'sep') {
      L.push(una('h', 'h'));
      L.push(una('m', 'm'));
    } else L.push(una('u', modo === 'jov' ? 'j' : 't'));
    // Mantener un título legible también en las versiones con un solo campo.
    let titulo = v('titulo').slice(0, 90);
    if (modo === 'sep') {
      titulo =
        L[0].tema === L[1].tema
          ? L[0].tema
          : L.map((s) => GRUPO[s.g] + ' · ' + s.tema).join(' / ');
    }
    return {
      titulo,
      dia: v('dia'),
      modo: modo,
      ses: L,
    };
  }
  function errorCharla(c) {
    if (!c.dia) return ['dia', 'Elige el día de la charla.'];
    if (c.modo === 'sep') {
      const falta = c.ses.find((s) => !s.tema);
      if (falta)
        return [
          falta.g + '_tema',
          'Escribe el tema de la charla de ' +
            GRUPO[falta.g].toLowerCase() +
            '.',
        ];
    } else if (!c.titulo) return ['titulo', 'Escribe el tema de la charla.'];
    if (c.modo === 'jov' && !c.ses[0].da)
      return [
        'u_da',
        'Una charla para jóvenes la tiene que llevar un adulto. Escribe quién la da.',
      ];
    return null;
  }

  /* ---------- turnos de oración y adoración ----------
   d.turnosOr=[{id,titulo,lugar,intencion,tipo:'horas'|'dias',dia,desde,hasta,tramo,rep,d0,n,huecos:{clave:[fam]},familia,autor,fecha}] */
  function hmMin(s) {
    var p = (s || '0:0').split(':');
    return +p[0] * 60 + +p[1];
  }
  function minHm(m) {
    return p2(Math.floor(m / 60)) + ':' + p2(m % 60);
  }
  function fechasTurno(t) {
    if (t.tipo === 'dias') {
      var a = diaDe(t.d0),
        L = [];
      for (var i = 0; i < t.n; i++)
        L.push(ymd(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i)));
      return L;
    }
    if (!t.rep) return [t.dia];
    var dw = diaDe(t.dia).getDay(),
      h = new Date(),
      L2 = [],
      d = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    if (t.dia > ymd(d)) d = diaDe(t.dia);
    while (d.getDay() !== dw) d.setDate(d.getDate() + 1);
    var ult =
      ymd(d) === hoyStr() &&
      hmMin(t.hasta) <= h.getHours() * 60 + h.getMinutes();
    if (ult) d.setDate(d.getDate() + 7);
    for (var k = 0; k < 2; k++) {
      L2.push(ymd(d));
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
    }
    return L2;
  }
  function tramosTurno(t) {
    var L = [],
      a = hmMin(t.desde),
      b = hmMin(t.hasta),
      st = Math.max(15, +t.tramo || 60);
    if (b <= a) b += 24 * 60;
    for (var m = a; m < b; m += st)
      L.push([minHm(m % 1440), minHm(Math.min(m + st, b) % 1440)]);
    return L;
  }
  function turnosVivos() {
    var hs = hoyStr();
    return (S.data.turnosOr || [])
      .filter(function (t) {
        var F = fechasTurno(t);
        return F[F.length - 1] >= hs;
      })
      .sort(function (a, b) {
        return fechasTurno(a)[0] < fechasTurno(b)[0] ? -1 : 1;
      });
  }
  function segOracion() {
    var sg = S.oraSeg || get('oraseg') || 'i';
    S.oraSeg = sg;
    return (
      '<div class="seg seg2" role="tablist"><button role="tab" data-a="oraseg" data-v="i" class="' +
      (sg === 'i' ? 'on' : '') +
      '">Intenciones</button><button role="tab" data-a="oraseg" data-v="t" class="' +
      (sg === 't' ? 'on' : '') +
      '">Turnos</button></div>'
    );
  }
  function vTurnosOr() {
    var h = '';
    if (S.form === 'turnoor') return formTurnoOr();
    h +=
      '<button class="btn add" data-a="form" data-v="turnoor">' +
      IC.mas +
      'Nuevo turno de oración</button>';
    var T = turnosVivos(),
      C = (S.data.intenciones || []).filter(function (i) {
        if (!i.cadena || i.cumplida) return false;
        var a = diaDe(i.cadena.desde);
        return (
          ymd(
            new Date(
              a.getFullYear(),
              a.getMonth(),
              a.getDate() + i.cadena.dias - 1,
            ),
          ) >= hoyStr()
        );
      });
    if (!T.length && !C.length)
      h +=
        '<div class="empty"><b>No hay turnos todavía</b><p>Por ejemplo: una hora de adoración por familia el jueves, o un Rosario cada día por una intención.</p></div>';
    T.forEach(function (t) {
      h += tarjetaTurnoOr(t);
    });
    if (C.length) {
      h += '<h2 class="lh">Cadenas por una intención</h2>';
      C.forEach(function (i) {
        h += tarjetaIntencion(i);
      });
    }
    return h;
  }
  function tarjetaTurnoOr(t) {
    var hs = hoyStr(),
      ahora = new Date(),
      mins = ahora.getHours() * 60 + ahora.getMinutes(),
      H = t.huecos || {},
      libres = 0,
      h = '';
    h +=
      '<article class="card tor' +
      (esNuevo(t, 'oracion') ? ' nuevo' : '') +
      '"><span class="pinb">' +
      IC.ora +
      (t.tipo === 'dias' ? 'Turnos por días' : 'Turnos por horas') +
      (t.rep ? ' · cada ' + DIA[diaDe(t.dia).getDay()] : '') +
      '</span>' +
      '<h2>' +
      esc(t.titulo) +
      '</h2>' +
      (t.lugar ? '<p class="where">' + esc(t.lugar) + '</p>' : '') +
      (t.intencion
        ? '<p class="nota">Por ' +
          esc(t.intencion.replace(/^por\s+/i, '')) +
          '</p>'
        : '');
    if (t.tipo === 'dias') {
      h += '<div class="cadena">';
      fechasTurno(t).forEach(function (k) {
        var d = diaDe(k),
          F = (H[k] || []).filter(famNombre),
          mio = F.indexOf(S.fam) >= 0;
        if (!F.length && k >= hs) libres++;
        h +=
          '<div class="cd' +
          (k === hs ? ' hoy' : '') +
          (k < hs ? ' pasado' : '') +
          '"><span class="cdd">' +
          cap(DIA[d.getDay()]).slice(0, 3) +
          ' ' +
          d.getDate() +
          '</span><span class="cdf">' +
          (F.length
            ? F.map(function (f) {
                return esc(famNombre(f));
              }).join(', ')
            : '<i>Libre</i>') +
          '</span>' +
          (!ADMIN && S.fam && k >= hs
            ? '<button data-a="tor" data-id="' +
              t.id +
              '" data-k="' +
              k +
              '" class="' +
              (mio ? 'on' : '') +
              '">' +
              (mio ? 'Rezamos' : 'Me apunto') +
              '</button>'
            : '') +
          '</div>';
      });
      h += '</div>';
    } else
      fechasTurno(t).forEach(function (k) {
        var d = diaDe(k);
        h +=
          '<p class="k3 tord">' +
          (k === hs ? 'Hoy, ' : '') +
          fmtDia(d) +
          ' · ' +
          esc(t.desde) +
          '–' +
          esc(t.hasta) +
          '</p><div class="cadena">';
        tramosTurno(t).forEach(function (r) {
          var key = k + 'T' + r[0],
            F = (H[key] || []).filter(famNombre),
            mio = F.indexOf(S.fam) >= 0,
            pas = k < hs || (k === hs && hmMin(r[1]) <= mins);
          if (!F.length && !pas) libres++;
          h +=
            '<div class="cd' +
            (pas ? ' pasado' : '') +
            '"><span class="cdd">' +
            r[0] +
            '</span><span class="cdf">' +
            (F.length
              ? F.map(function (f) {
                  return esc(famNombre(f));
                }).join(', ')
              : '<i>Libre</i>') +
            '</span>' +
            (!ADMIN && S.fam && !pas
              ? '<button data-a="tor" data-id="' +
                t.id +
                '" data-k="' +
                key +
                '" class="' +
                (mio ? 'on' : '') +
                '">' +
                (mio ? 'Vamos' : 'Me apunto') +
                '</button>'
              : '') +
            '</div>';
        });
        h += '</div>';
      });
    h +=
      '<p class="whof">' +
      (libres
        ? libres +
          (libres === 1 ? ' hueco libre' : ' huecos libres') +
          ': apuntaos al que podáis.'
        : 'Todos los huecos están cubiertos.') +
      '</p>';
    if (!ADMIN)
      h +=
        '<div class="acts"><button data-a="share" data-t="tor" data-id="' +
        t.id +
        '">' +
        IC.share +
        'Compartir</button></div>';
    if (ADMIN || (S.fam && t.familia === S.fam))
      h +=
        '<div class="acts own"><button class="danger" data-a="tor-borrar" data-id="' +
        t.id +
        '">Borrar</button></div>';
    return h + '</article>';
  }
  function formTurnoOr() {
    var hs = hoyStr();
    return (
      '<form class="card fm tof" data-f="turnoor"><h2>Nuevo turno de oración</h2>' +
      '<label>Qué<input name="titulo" required maxlength="80" placeholder="Adoración en la parroquia, Rosario…"></label>' +
      '<div class="rseg"><label><input type="radio" name="tipo" value="horas" checked><span>Por horas</span></label><label><input type="radio" name="tipo" value="dias"><span>Por días</span></label></div>' +
      '<div class="tx-horas"><div class="g2"><label>Día<input type="date" name="dia" min="' +
      hs +
      '" value="' +
      hs +
      '"></label><label>Cada turno<select name="tramo"><option value="30">30 minutos</option><option value="60" selected>1 hora</option></select></label></div>' +
      '<div class="g2"><label>Desde<input type="time" name="desde" value="20:00"></label><label>Hasta<input type="time" name="hasta" value="22:00"></label></div>' +
      '<label class="chk"><input type="checkbox" name="rep"> Repetir cada semana ese día</label></div>' +
      '<div class="tx-dias"><div class="g2"><label>Desde<input type="date" name="d0" min="' +
      hs +
      '" value="' +
      hs +
      '"></label><label>Durante<select name="n"><option value="3">3 días</option><option value="7" selected>7 días</option><option value="9">9 días (novena)</option><option value="14">14 días</option><option value="30">30 días</option></select></label></div></div>' +
      '<label>Dónde (opcional)<input name="lugar" maxlength="100" placeholder="Parroquia de Cubas, cada uno en casa…"></label>' +
      '<label>Por qué intención (opcional)<input name="intencion" maxlength="120" placeholder="Por las familias del grupo"></label>' +
      '<p class="hint">Cada familia se apunta a los huecos que pueda. La víspera le llega un aviso.</p>' +
      '<div class="acts"><button class="btn" type="submit">Publicar</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
    );
  }

  return {
    fechasTurno,
    vOracion,
    vCharlas,
    charlasProx,
    GRUPO,
    temaSesion,
    resumenTemas,
    textoCharla,
    errorCharla,
    formCharla,
    formTurnoOr,
    tarjetaCharla,
    turnosVivos,
    tarjetaTurnoOr,
    leeCharla,
    hmMin,
  };
}
