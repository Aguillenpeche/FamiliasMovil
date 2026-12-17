import { IC } from './iconos.js';
import { ADMIN } from './almacen.js';
import { charlasPorDia, primeraHora, temaSesion } from './actividades.js';
import {
  esc,
  MES,
  MESC,
  parseLocal,
  hoyStr,
  p2,
  hhmm,
  cap,
  fmtDia,
  fmtRel,
} from './utilidades.js';

export function crearAgenda({
  S,
  famNombre,
  esNuevo,
  botonesEv,
  coleOn,
  segPlanes,
  vColegio,
  porId,
  fechasTurno,
  miembros,
  GRUPO,
  etiquetaAviso,
  tarjetaAviso,
  tarjetaCharla,
  tarjetaTurnoOr,
  aniversarios,
}) {
  /* ---------- planes ---------- */
  function proximos() {
    var hoy = hoyStr();
    return (S.data.planes || [])
      .filter(function (p) {
        return (p.inicio || '').slice(0, 10) >= hoy;
      })
      .sort(function (a, b) {
        return a.inicio < b.inicio ? -1 : 1;
      });
  }
  function totalPlan(p) {
    var ap = p.apuntados || {},
      t = 0;
    Object.keys(ap).forEach(function (k) {
      t += ap[k] || 0;
    });
    return t;
  }
  function tarjetaPlan(p, corta) {
    var t = parseLocal(p.inicio),
      ap = p.apuntados || {},
      tot = 0,
      fams = [];
    Object.keys(ap).forEach(function (k) {
      if (ap[k] > 0) {
        tot += ap[k];
        fams.push(esc(famNombre(k) || 'Familia') + ' (' + ap[k] + ')');
      }
    });
    var mio = ap[S.fam] || 0,
      puedo = !ADMIN && S.fam,
      dueño = !ADMIN && !!S.fam && p.familia === S.fam,
      lleno = p.plazas && tot >= p.plazas;
    var co = p.coches || {},
      cot = 0,
      cof = [];
    Object.keys(co).forEach(function (k) {
      if (co[k] > 0) {
        cot += co[k];
        cof.push(esc(famNombre(k) || 'Familia') + ' (' + co[k] + ')');
      }
    });
    var h =
      '<article class="card plan' +
      (esNuevo(p, 'planes') ? ' nuevo' : '') +
      '"><div class="pd"><span class="dd">' +
      (t ? t.getDate() : '') +
      '</span><span class="mm">' +
      (t ? MESC[t.getMonth()] : '') +
      '</span></div><div class="pc">' +
      '<h2>' +
      esc(p.titulo) +
      '</h2><p class="when">' +
      (t ? fmtRel(t) + ', ' + hhmm(t) : '') +
      (p.fin ? ' – ' + esc(p.fin) : '') +
      '</p>' +
      '<p class="where">' +
      esc(p.donde) +
      '</p>';
    if (!corta) {
      h +=
        (p.que ? '<p class="tx">' + esc(p.que) + '</p>' : '') +
        '<dl><dt>Edades</dt><dd>De ' +
        p.edadMin +
        ' a ' +
        p.edadMax +
        ' años</dd><dt>Responsable</dt><dd>' +
        esc(p.adulto) +
        '</dd>' +
        (p.llevar ? '<dt>Llevar</dt><dd>' + esc(p.llevar) + '</dd>' : '') +
        (p.plazas ? '<dt>Plazas</dt><dd>' + p.plazas + '</dd>' : '') +
        '</dl>';
    }
    h +=
      '<p class="who">' +
      (tot
        ? 'Van ' + tot + (tot === 1 ? ' chico' : ' chicos')
        : 'Aún no se ha apuntado nadie') +
      (p.plazas
        ? ' · ' +
          (lleno
            ? 'completo'
            : p.plazas -
              tot +
              (p.plazas - tot === 1 ? ' plaza libre' : ' plazas libres'))
        : '') +
      '</p>' +
      (tot && !corta ? '<p class="whof">' + fams.join(' · ') + '</p>' : '');
    var NV = Object.keys(p.nov || {}).filter(function (k) {
        return famNombre(k);
      }),
      yoNo = !!(p.nov && p.nov[S.fam]);
    if (!corta && NV.length)
      h +=
        '<p class="whof">No van: ' +
        NV.map(function (k) {
          return esc(famNombre(k));
        }).join(', ') +
        '</p>';
    if (!corta && cot)
      h +=
        '<p class="whof">Coches: ' +
        cof.join(' · ') +
        ' · ' +
        cot +
        (cot === 1 ? ' plaza' : ' plazas') +
        '</p>';
    if (!corta && puedo && yoNo)
      h +=
        '<div class="nova"><span>' +
        IC.ok +
        'Habéis dicho que no podéis ir</span><button data-a="plan-si" data-id="' +
        p.id +
        '">Cambiar</button></div>';
    if (!corta && puedo && !yoNo) {
      h +=
        '<div class="step"><span>Chicos<small>de vuestra familia</small></span><button data-a="menos" data-id="' +
        p.id +
        '" aria-label="Uno menos">−</button><b>' +
        mio +
        '</b><button data-a="mas" data-id="' +
        p.id +
        '" aria-label="Uno más"' +
        (lleno ? ' disabled' : '') +
        '>+</button></div>';
      h +=
        '<div class="step"><span>Coche<small>plazas libres</small></span><button data-a="coche" data-d="-1" data-id="' +
        p.id +
        '" aria-label="Una plaza menos">−</button><b>' +
        (co[S.fam] || 0) +
        '</b><button data-a="coche" data-d="1" data-id="' +
        p.id +
        '" aria-label="Una plaza más">+</button></div>';
    }
    if (!corta) h += botonesEv('plan', p.id);
    if (!corta && puedo && !dueño && !yoNo)
      h +=
        '<div class="acts"><button data-a="noir" data-id="' +
        p.id +
        '">No podemos ir</button></div>';
    if (!corta && dueño) h += '<p class="org">Lo propone tu familia</p>';
    if (!corta && (dueño || ADMIN))
      h +=
        '<div class="acts">' +
        (dueño
          ? '<button data-a="form" data-v="plan:' + p.id + '">Editar</button>'
          : '') +
        '<button class="danger" data-a="borrar-plan" data-id="' +
        p.id +
        '">' +
        (ADMIN ? 'Borrar el plan' : 'Cancelar el plan') +
        '</button></div>';
    return h + '</div></article>';
  }
  function vPlanes() {
    if (!coleOn() || ADMIN) return vQuedadas();
    return segPlanes() + (S.plSeg === 'c' ? vColegio() : vQuedadas());
  }
  function vQuedadas() {
    var ed =
      S.form && S.form.indexOf('plan:') === 0
        ? porId(S.data.planes, S.form.slice(5))
        : null;
    var h =
      S.form === 'plan' || ed
        ? formPlan(ed)
        : '<button class="btn add" data-a="form" data-v="plan">' +
          IC.mas +
          'Proponer un plan</button>';
    var L = proximos();
    if (!L.length)
      h +=
        '<div class="empty"><b>No hay planes a la vista</b><p>Propón uno para los chicos del grupo.</p><button class="btn" data-a="form" data-v="plan">Proponer el primer plan</button></div>';
    L.forEach(function (p) {
      h += tarjetaPlan(p, false);
    });
    return h;
  }
  function eventosAgenda() {
    var ev = {},
      y0 = new Date().getFullYear();
    function add(k, e) {
      (ev[k] = ev[k] || []).push(e);
    }
    (S.data.planes || []).forEach(function (p) {
      if (p.inicio)
        add(p.inicio.slice(0, 10), { t: 'p', x: p, h: p.inicio.slice(11, 16) });
    });
    (S.data.tablon || []).forEach(function (a) {
      if (a.cuando)
        add(a.cuando.slice(0, 10), { t: 'a', x: a, h: a.cuando.slice(11, 16) });
    });
    (S.data.charlas || []).flatMap(charlasPorDia).forEach(function (c) {
      add(c.dia, { t: 'h', x: c, h: primeraHora(c) });
    });
    (S.data.turnosOr || []).forEach(function (t) {
      fechasTurno(t).forEach(function (k) {
        add(k, { t: 'o', x: t, h: t.tipo === 'dias' ? '' : t.desde });
      });
    });
    const anios = new Set([y0 - 1, y0, y0 + 1]);
    if (S.mes && /^\d{4}-\d{2}$/.test(S.mes)) anios.add(Number(S.mes.slice(0,4)));
    function anual(md, evento) {
      if (!/^\d{2}-\d{2}$/.test(md)) return;
      for (const y of anios) {
        const k = y + '-' + md;
        const fecha = new Date(k + 'T12:00Z');
        if (!Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0,10) !== k) continue;
        const e = evento(y, k);
        if (e) add(k, e);
      }
    }
    const familias = new Map((S.data.familias || []).map((f) => [f.id, f]));
    for (const f of familias.values()) {
      if (f.boda) anual(f.boda, () => ({ t: 'b', x: f, h: '' }));
      for (const m of miembros(f.id)) {
        const n = /^(\d{4})-(\d{2}-\d{2})$/.exec(m.f || '');
        if (!n || !m.n) continue;
        anual(n[2], (y) => y < Number(n[1]) ? null : {
          t: 'c', h: '',
          x: { nombre: m.n, fam: f.nombre, hijo: m.r === 'h', cumple: y - Number(n[1]) },
        });
      }
    }
    const hoy = hoyStr();
    for (const c of S.data.cumplesGrupo || []) {
      const f = familias.get(c.familia);
      if (!f || f.id === S.fam || !c.nombre) continue;
      anual(c.md, (_, k) => ({
        t: 'c', h: '',
        x: { nombre: c.nombre, fam: f.nombre, compartido: true,
          cumple: k === hoy && c.hoy === hoy && Number.isInteger(c.edad) ? c.edad : null },
      }));
    }
    Object.keys(ev).forEach(function (k) {
      ev[k].sort(function (a, b) {
        return (a.h || '00:00').localeCompare(b.h || '00:00');
      });
    });
    return ev;
  }
  function edadAgenda(x) {
    return (x.hijo || x.compartido) && Number.isInteger(x.cumple) && x.cumple > 0
      ? ' · cumple ' + x.cumple + (x.cumple === 1 ? ' año' : ' años') : '';
  }
  function detalleAgenda(e) {
    // Agrupar solo cuando las dos sesiones caen en el mismo día.
    if (e.t === 'h') {
      return e.x.ses
        .map((s) => {
          const sitio = s.casa ? 'En casa de ' + famNombre(s.casa) : s.lugar;
          const grupo =
            s.g === 't' ? 'Charla conjunta' : 'Charla · ' + GRUPO[s.g];
          const datos = [grupo, s.hora, sitio].filter(Boolean).join(' · ');
          return (
            '<span class="tema-agenda">' +
            esc(temaSesion(e.x, s)) +
            '<small>' +
            esc(datos) +
            '</small></span>'
          );
        })
        .join('');
    }
    var tit =
        e.t === 'c'
          ? 'Cumpleaños de ' + esc(e.x.nombre)
          : e.t === 'b'
            ? 'Aniversario de boda · ' + esc(e.x.nombre)
            : esc(e.x.titulo),
      sub =
        e.t === 'c'
          ? esc(e.x.fam) + edadAgenda(e.x)
          : e.t === 'o'
            ? 'Turnos de oración' + (e.x.lugar ? ' · ' + esc(e.x.lugar) : '')
            : e.t === 'p'
              ? 'Plan' + (e.x.donde ? ' · ' + esc(e.x.donde) : '')
              : e.t === 'a'
                ? (etiquetaAviso(e.x) || 'Aviso') +
                  (e.x.lugar ? ' · ' + esc(e.x.lugar) : '')
                : 'Felicitadles y rezad por ellos';
    return tit + '<small>' + (e.h ? esc(e.h) + ' · ' : '') + sub + '</small>';
  }
  function filaAgenda(k, e) {
    var t = parseLocal(k + 'T00:00');
    return (
      '<a class="row ag" href="#" data-a="dia" data-v="' +
      k +
      '"><span class="agd"><b>' +
      t.getDate() +
      '</b>' +
      MESC[t.getMonth()] +
      '</span><span class="agi ' +
      e.t +
      '"></span><span class="t">' +
      detalleAgenda(e) +
      '</span></a>'
    );
  }
  function vAgenda() {
    var hoy = new Date(),
      base = S.mes
        ? parseLocal(S.mes + '-01T00:00')
        : new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    var y = base.getFullYear(),
      m = base.getMonth(),
      primero = new Date(y, m, 1),
      off = (primero.getDay() + 6) % 7,
      ndias = new Date(y, m + 1, 0).getDate();
    var ev = eventosAgenda(),
      hs = hoyStr();
    var sel = S.diaSel || hs,
      h =
        '<div class="mes card"><div class="mesh"><button data-a="mes" data-d="-1" aria-label="Mes anterior">‹</button><b>' +
        cap(MES[m]) +
        ' ' +
        y +
        '</b><button data-a="mes" data-d="1" aria-label="Mes siguiente">›</button></div><div class="mesg">';
    ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach(function (d) {
      h += '<span class="dw">' + d + '</span>';
    });
    for (var i = 0; i < off; i++) h += '<span></span>';
    for (var d = 1; d <= ndias; d++) {
      var k = y + '-' + p2(m + 1) + '-' + p2(d),
        E = ev[k] || [],
        tipos = {};
      E.forEach(function (e) {
        tipos[e.t] = 1;
      });
      h +=
        '<button data-a="dia" aria-pressed="' +
        (k === sel) +
        '" aria-label="' +
        d +
        ' de ' +
        MES[m] +
        ' de ' +
        y +
        (E.length
          ? ', ' + E.length + (E.length === 1 ? ' actividad' : ' actividades')
          : '') +
        '" data-v="' +
        k +
        '" class="md' +
        (k === hs ? ' hoy' : '') +
        (k === sel ? ' sel' : '') +
        (k < hs ? ' pas' : '') +
        '">' +
        d +
        (E.length
          ? '<span class="pts">' +
            ['p', 'a', 'h', 'o', 'b', 'c']
              .filter(function (t) {
                return tipos[t];
              })
              .map(function (t) {
                return '<i class="' + t + '"></i>';
              })
              .join('') +
            '</span>'
          : '') +
        '</button>';
    }
    h +=
      '</div><p class="leyenda"><span><i class="p"></i>Planes</span><span><i class="a"></i>Avisos</span><span><i class="h"></i>Charlas</span><span><i class="o"></i>Turnos</span><span><i class="b"></i>Aniversarios</span><span><i class="c"></i>Cumpleaños</span></p></div>';
    var E2 = ev[sel] || [],
      t = parseLocal(sel + 'T00:00');
    h +=
      '<h2 class="lh">' +
      (sel === hs ? 'Hoy, ' : '') +
      (t ? fmtDia(t) : '') +
      '</h2>';
    if (!E2.length) h += '<div class="empty"><p>Nada este día.</p></div>';
    E2.forEach(function (e) {
      h +=
        e.t === 'c'
          ? '<article class="card aniv"><span class="pinb">' +
            IC.tarta +
            'Cumpleaños</span><h2>' +
            esc(e.x.nombre) +
            '</h2><p class="tx">' +
            esc(e.x.fam) +
            edadAgenda(e.x) +
            '</p></article>'
          : e.t === 'p'
            ? tarjetaPlan(e.x, false)
            : e.t === 'a'
              ? tarjetaAviso(e.x)
              : e.t === 'h'
                ? tarjetaCharla(e.x)
                : e.t === 'o'
                  ? tarjetaTurnoOr(e.x)
                  : '<article class="card aniv"><span class="pinb">' +
                    IC.anillo +
                    'Aniversario de boda</span><h2>' +
                    esc(e.x.nombre) +
                    '</h2><p class="tx">Felicitadles y rezad por ellos.</p></article>';
    });
    var fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30),
      kf =
        fin.getFullYear() +
        '-' +
        p2(fin.getMonth() + 1) +
        '-' +
        p2(fin.getDate());
    var prox = Object.keys(ev)
        .filter(function (k) {
          return k >= hs && k <= kf;
        })
        .sort(),
      filas = '';
    prox.forEach(function (k) {
      ev[k].forEach(function (e) {
        filas += filaAgenda(k, e);
      });
    });
    h +=
      '<h2 class="lh">Próximos 30 días</h2>' +
      (filas
        ? '<div class="list">' + filas + '</div>'
        : '<div class="empty"><p>No hay nada previsto.</p></div>');
    h += aniversarios(true);
    return h;
  }
  function formPlan(ed) {
    var x = ed || {},
      ed1 = '';
    for (var i = 3; i <= 17; i++)
      ed1 +=
        '<option' +
        (i === (x.edadMin || 6) ? ' selected' : '') +
        '>' +
        i +
        '</option>';
    var ed2 = '';
    for (var j = 3; j <= 17; j++)
      ed2 +=
        '<option' +
        (j === (x.edadMax || 12) ? ' selected' : '') +
        '>' +
        j +
        '</option>';
    return (
      '<form class="card fm" data-f="plan"><h2>' +
      (ed ? 'Editar plan' : 'Nuevo plan') +
      '</h2>' +
      (ed ? '<input type="hidden" name="id" value="' + ed.id + '">' : '') +
      '<label>Título<input name="titulo" required maxlength="80" value="' +
      esc(x.titulo || '') +
      '" placeholder="Tarde de juegos, excursión…"></label>' +
      '<label>Qué vamos a hacer<textarea name="que" rows="2" maxlength="300">' +
      esc(x.que || '') +
      '</textarea></label>' +
      '<label>Dónde<input name="donde" required maxlength="120" value="' +
      esc(x.donde || '') +
      '" placeholder="En casa de la Familia …, el parque…"></label>' +
      '<div class="g2"><label>Día<input type="date" name="dia" required min="' +
      hoyStr() +
      '" value="' +
      esc((x.inicio || '').slice(0, 10)) +
      '"></label><label>Desde<input type="time" name="hora" required value="' +
      esc((x.inicio || '').slice(11, 16) || '17:00') +
      '"></label></div>' +
      '<div class="g2"><label>Hasta<input type="time" name="fin" required value="' +
      esc(x.fin || '20:00') +
      '"></label><label>Plazas (opcional)<input type="number" name="plazas" min="0" max="60" value="' +
      (x.plazas || '') +
      '" placeholder="Sin límite"></label></div>' +
      '<label>Llevar<input name="llevar" maxlength="120" value="' +
      esc(x.llevar || '') +
      '" placeholder="Merienda…"></label>' +
      '<label>Adulto responsable<input name="adulto" required maxlength="80" value="' +
      esc(x.adulto || famNombre(S.fam)) +
      '"></label>' +
      '<div class="g2"><label>Edad desde<select name="emin">' +
      ed1 +
      '</select></label><label>hasta<select name="emax">' +
      ed2 +
      '</select></label></div>' +
      (ed
        ? ''
        : '<label>¿Cuántos van de tu familia?<input type="number" name="n" min="0" max="8" value="1"></label>') +
      '<p class="hint warn">Lo ven todas las familias del grupo. No pongas nombres de niños, direcciones exactas ni teléfonos.</p>' +
      '<div class="acts"><button class="btn" type="submit">' +
      (ed ? 'Guardar cambios' : 'Publicar el plan') +
      '</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
    );
  }

  return {
    vPlanes,
    vAgenda,
    proximos,
    eventosAgenda,
    filaAgenda,
    tarjetaPlan,
    totalPlan,
  };
}
