import { QR } from './qr.js';
import { IC } from './iconos.js';
import { ADMIN, DEMO, INDIVIDUAL, ST, gh } from './almacen.js';
import { esc, MES, hace, p2, cap, fmtDia } from './utilidades.js';

export function crearDirectorio({
  copiasIntegradas = false,
  miembros,
  S,
  FICHAS,
  edad,
  coleOn,
  coleN,
  coles,
  cifraFicha,
  cambia,
  FCACHE,
  alerta,
  pinta,
  cumplesHecho,
  asegurarCumples,
  porId,
  famNombre,
  bloqueAvisos,
  aniversarios,
  tarjetaPlan,
  bloqueColeCfg,
  estado,
  cargar,
}) {
  /* mi familia (app de familias) */
  function vistaFicha() {
    var M = miembros(S.fam),
      cifr = S.data.fichas && S.data.fichas[S.fam];
    if (cifr && !FICHAS[S.fam])
      return '<h2 class="lh">Ficha de la familia</h2><div class="card"><p class="hint">Abriendo la ficha…</p></div>';
    if (!M.length || S.form === 'ficha') return formFicha();
    return (
      '<h2 class="lh">Ficha de la familia</h2><button class="card ver fichav" data-a="form" data-v="ficha"><span class="fl">' +
      M.map(function (x) {
        var e = x.r === 'h' ? edad(x.f) : null;
        return (
          '<span class="fm1"><b>' +
          esc(x.n) +
          '</b><small>' +
          (x.r === 'h' ? 'Hijo o hija' : 'Padre o madre') +
          (x.f
            ? ' · ' +
              (x.r === 'h'
                ? (e !== null ? e + ' años · ' : '') +
                  'cumple el ' +
                  fCorta(x.f)
                : 'cumple el ' + fCorta(x.f))
            : '') +
          (INDIVIDUAL && x.compartirCumple && x.f
            ? (x.compartirCumple === 'edad' ? ' · Compartido con edad' : ' · Compartido sin edad')
            : '') +
          (x.r === 'h' && x.c && coleOn() && coleN(x.c)
            ? ' · ' + esc(coleN(x.c))
            : '') +
          '</small></span>'
        );
      }).join('') +
      '</span><span class="ved">Editar</span></button>'
    );
  }
  function formFicha() {
    var M =
      S.fichaEd ||
      miembros(S.fam).map(function (x) {
        return { n: x.n, r: x.r, f: x.f, id: x.id, c: x.c, compartirCumple: x.compartirCumple };
      });
    if (!M.length)
      M = [
        { n: '', r: 'p', f: '' },
        { n: '', r: 'p', f: '' },
      ];
    var cargando = S.data.fichas && S.data.fichas[S.fam] && !FICHAS[S.fam];
    var h =
      '<h2 class="lh">Ficha de la familia</h2><form class="card fm ficha" data-f="ficha">';
    if (cargando) h += '<p class="hint">Abriendo la ficha…</p>';
    M.forEach(function (x, i) {
      h +=
        '<div class="miem"><div class="g2 g2a"><label>Nombre<input name="n' +
        i +
        '" maxlength="40" value="' +
        esc(x.n || '') +
        '" placeholder="' +
        (x.r === 'h' ? 'Nombre del hijo o hija' : 'Nombre') +
        '"></label>' +
        '<label>' +
        (x.r === 'h' ? 'Nacimiento' : 'Cumpleaños') +
        '<input type="date" name="f' +
        i +
        '" value="' +
        esc(x.f || '') +
        '"></label></div>' +
        '<div class="miema"><select name="r' +
        i +
        '" aria-label="Papel en la familia"><option value="p"' +
        (x.r !== 'h' ? ' selected' : '') +
        '>Padre o madre</option><option value="h"' +
        (x.r === 'h' ? ' selected' : '') +
        '>Hijo o hija</option></select>' +
        (x.r === 'h' && edad(x.f) !== null
          ? '<span class="edad">' + edad(x.f) + ' años</span>'
          : '') +
        '<button type="button" class="mini danger" data-a="miem-quitar" data-i="' +
        i +
        '">Quitar</button></div>' +
        '<input type="hidden" name="id' +
        i +
        '" value="' +
        esc(x.id || '') +
        '">' +
        (x.r === 'h' && coleOn()
          ? '<label class="mcole">Colegio<select name="c' +
            i +
            '"><option value="">No va en el cuadrante</option>' +
            coles()
              .map(function (c) {
                return (
                  '<option value="' +
                  c.id +
                  '"' +
                  (x.c === c.id ? ' selected' : '') +
                  '>' +
                  esc(c.n) +
                  '</option>'
                );
              })
              .join('') +
            '</select></label>'
          : '<input type="hidden" name="c' +
            i +
            '" value="' +
            esc(x.c || '') +
            '">') +
        (INDIVIDUAL && !ADMIN
          ? '<label class="compartir-cumple">Cumpleaños en el grupo<select name="compartir' + i + '">' +
            '<option value="">Privado</option>' +
            '<option value="dia"' + (x.compartirCumple === 'dia' ? ' selected' : '') + '>Nombre y fecha sin edad</option>' +
            '<option value="edad"' + (x.compartirCumple === 'edad' ? ' selected' : '') + '>Nombre, fecha y edad</option>' +
            '</select></label>' : '') +
        '</div>';
    });
    h +=
      '<div class="acts"><button type="button" data-a="miem-mas" data-v="h">' +
      IC.mas +
      'Añadir hijo o hija</button><button type="button" data-a="miem-mas" data-v="p">' +
      IC.mas +
      'Añadir adulto</button></div>' +
      (INDIVIDUAL ? '<p class="hint">Solo vuestra familia y Administración pueden abrir la ficha. Si compartís un cumpleaños, el grupo verá el primer nombre, la familia, el día y el mes. Si incluís la edad, solo se mostrará ese día y permitirá deducir el año de nacimiento. Podéis volver a «Privado» cuando queráis.</p>' : '<p class="hint">La ficha se guarda cifrada en el grupo.</p>') +
      '<div class="acts"><button class="btn" type="submit">Guardar la ficha</button>' +
      (miembros(S.fam).length
        ? '<button type="button" data-a="ficha-cancelar">Cancelar</button>'
        : '') +
      '</div></form>';
    return h;
  }
  function guardaFicha(M, msg) {
    var famf = S.fam;
    M.forEach(function (x) {
      if (!x.id) x.id = Math.random().toString(36).slice(2, 7);
      if (x.r !== 'h' || !x.c) delete x.c;
    });
    return cifraFicha({ m: M }, S.token)
      .then(function (enc) {
        return cambia(function (d) {
          d.fichas = d.fichas || {};
          if (M.length) d.fichas[famf] = enc;
          else delete d.fichas[famf];
        });
      })
      .then(function (ok) {
        if (ok) {
          FICHAS[famf] = { m: M };
          FCACHE[famf] = ((S.data.fichas && S.data.fichas[famf]) || {}).c;
          S.form = null;
          alerta(msg);
          pinta();
          delete cumplesHecho[famf];
          setTimeout(asegurarCumples, 1500);
        }
        return ok;
      });
  }
  function directorio(soloId) {
    var L = (S.data.familias || []).filter(function (f) {
      return !soloId || f.id === soloId;
    });
    return (
      '<div class="list dir">' +
      L.map(function (f) {
        var M = miembros(f.id),
          P = M.filter(function (x) {
            return x.r !== 'h';
          }),
          H = M.filter(function (x) {
            return x.r === 'h';
          });
        var lin =
          (P.length
            ? '<span class="dl">' +
              P.map(function (x) {
                return esc(x.n) + (x.f ? ' <i>' + fCorta(x.f) + '</i>' : '');
              }).join(' · ') +
              '</span>'
            : '') +
          (H.length
            ? '<span class="dl">' +
              H.map(function (x) {
                var e = edad(x.f);
                return esc(x.n) + (e !== null ? ' <i>' + e + ' años</i>' : '');
              }).join(' · ') +
              '</span>'
            : '');
        var bd = (f.boda || '').split('-');
        return (
          '<div class="row drow"><span class="t">' +
          esc(f.nombre) +
          (lin || (INDIVIDUAL && !ADMIN && f.id !== S.fam ? '' : '<span class="dl"><i>Sin ficha todavía</i></span>')) +
          (f.boda
            ? '<span class="dl"><i>Boda: ' +
              +bd[1] +
              ' ' +
              MES[+bd[0] - 1].slice(0, 3) +
              '</i></span>'
            : '') +
          '</span></div>'
        );
      }).join('') +
      '</div>'
    );
  }
  function fCorta(f) {
    var m = /^\d{4}-(\d\d)-(\d\d)$/.exec(f || '');
    return m ? +m[2] + ' ' + MES[+m[1] - 1].slice(0, 3) : '';
  }
  function leeFicha(fm) {
    var M = [];
    if (!fm) return S.fichaEd || [];
    for (var i = 0; fm.elements['n' + i]; i++)
      M.push({
        n: fm.elements['n' + i].value.trim().slice(0, 40),
        r: fm.elements['r' + i].value === 'h' ? 'h' : 'p',
        f: fm.elements['f' + i].value,
        id: (fm.elements['id' + i] || {}).value || '',
        c: (fm.elements['c' + i] || {}).value || '',
        ...(fm.elements['compartir' + i]?.value
          ? { compartirCumple: fm.elements['compartir' + i].value } : {}),
      });
    return M;
  }
  function selFecha(boda) {
    var b = (boda || '').split('-'),
      dd = '<option value="">—</option>',
      mm = '<option value="">—</option>';
    for (var i = 1; i <= 31; i++)
      dd +=
        '<option' +
        (+b[1] === i ? ' selected' : '') +
        ' value="' +
        p2(i) +
        '">' +
        i +
        '</option>';
    for (var j = 0; j < 12; j++)
      mm +=
        '<option' +
        (+b[0] === j + 1 ? ' selected' : '') +
        ' value="' +
        p2(j + 1) +
        '">' +
        cap(MES[j]) +
        '</option>';
    return (
      '<div class="g2"><label>Día<select name="d">' +
      dd +
      '</select></label><label>Mes<select name="m">' +
      mm +
      '</select></label></div>'
    );
  }
  function fBoda(boda) {
    var b = (boda || '').split('-');
    return boda ? +b[1] + ' de ' + MES[+b[0] - 1] : '';
  }
  function vFamilia() {
    var f = porId(S.data.familias, S.fam) || {},
      h = '';
    h +=
      '<div class="card"><p class="k2">Tu familia</p><h2 class="big">' +
      esc(famNombre(S.fam)) +
      '</h2><p class="meta">' +
      esc(S.data.grupo || '') +
      '</p>' +
      (INDIVIDUAL ? '</div>' : '<div class="acts"><button data-a="cambiar-fam">Cambiar de familia</button></div></div>');
    h += '<h2 class="lh">Aniversario de boda</h2>';
    if (f.boda && S.form !== 'boda')
      h +=
        '<button class="card ver" data-a="form" data-v="boda"><span class="vt">' +
        IC.anillo +
        '<span>' +
        fBoda(f.boda) +
        '<small>El grupo os felicitará ese día</small></span></span><span class="ved">Editar</span></button>';
    else
      h +=
        '<form class="card fm" data-f="boda">' +
        selFecha(f.boda) +
        '<p class="hint">Solo día y mes: ese día el grupo lo verá en el tablón para felicitaros y rezar por vosotros.</p>' +
        '<div class="acts"><button class="btn" type="submit">Guardar</button>' +
        (f.boda
          ? '<button type="button" data-a="form" data-v="">Cancelar</button><button type="button" class="danger" data-a="boda-quitar">Quitar la fecha</button>'
          : '') +
        '</div></form>';
    h += vistaFicha();
    return (
      h +
      '<h2 class="lh">Las familias del grupo</h2>' +
      directorio() +
      bloqueAvisos() +
      '<h2 class="lh">Compartir</h2><div class="list"><a class="row" href="#" data-a="qr"><span class="t">Compartir la app<small>Código QR y enlace para otra familia</small></span><span class="ch"></span></a></div>' +
      '<h2 class="lh">Este dispositivo</h2><div class="list"><a class="row" href="#" data-a="salir"><span class="t">Salir del grupo en este dispositivo<small>Para volver a entrar hará falta tu clave</small></span><span class="ch"></span></a></div>' +
      '<p class="inst" id="inst"></p>'
    );
  }

  /* administración: familias */
  function vFamilias() {
    var L = S.data.familias || [];
    var h =
      '<form class="card fm" data-f="familia"><label>Nueva familia<input name="nombre" required maxlength="40" placeholder="Familia …"></label><button class="btn" type="submit">Añadir</button>' +
      '<p class="hint">Puedes usar solo la inicial del apellido («Familia P.»): lo verán todas las familias del grupo.</p></form>';
    h +=
      '<h2 class="lh">' +
      L.length +
      (L.length === 1 ? ' familia' : ' familias') +
      '</h2>';
    h += L.length
      ? '<div class="list">' +
        L.map(function (f) {
          if (S.form === 'fam:' + f.id)
            return (
              '<form class="card fm famed" data-f="famed"><input type="hidden" name="id" value="' +
              f.id +
              '"><label>Nombre<input name="nombre" required maxlength="40" value="' +
              esc(f.nombre) +
              '"></label>' +
              '<p class="k3">Aniversario de boda</p>' +
              selFecha(f.boda) +
              '<div class="acts"><button class="btn" type="submit">Guardar</button><button type="button" data-a="form" data-v="">Cancelar</button><button type="button" class="danger" data-a="quitar-fam" data-id="' +
              f.id +
              '">Quitar del grupo</button></div></form>'
            );
          return (
            '<button class="row rowb" data-a="form" data-v="fam:' +
            f.id +
            '"><span class="t">' +
            esc(f.nombre) +
            '<small>' +
            (f.boda ? 'Boda: ' + fBoda(f.boda) : 'Sin fecha de boda') +
            '</small></span><span class="ved">Editar</span></button>'
          );
        }).join('') +
        '</div>'
      : '<div class="empty"><p>Añade la primera familia.</p></div>';
    h += '<h2 class="lh">Fichas de las familias</h2>' + directorio();
    h += aniversarios(true);
    h +=
      '<div class="card share"><p class="k2">Compartir la app</p><p>Enseña el código QR o envía el enlace. Entrega las claves en privado.</p><div class="acts"><button data-a="qr">' +
      IC.qr +
      'Ver el código QR</button><button data-a="compartir">' +
      IC.share +
      'Enviar el enlace</button></div></div>';
    return h;
  }
  function enlaceFamilias() {
    return new URL('./', location.href).href + (DEMO ? '?demo' : '');
  }
  function hojaQR() {
    var u = enlaceFamilias(),
      o = document.createElement('div');
    o.className = 'hoja';
    o.innerHTML =
      '<div class="hojai qrh" role="dialog" aria-label="Compartir la app"><p class="hojat">Compartir la app</p><div class="qrbox">' +
      QR.svg(u, '#13243A', '#FFFFFF') +
      '</div>' +
      '<p class="qrl">' +
      esc(u) +
      '</p><p class="hint">Escanear con el móvil y añadir la app a la pantalla de inicio.</p>' +
      '<button class="hojab" data-h="env">' +
      IC.share +
      'Enviar el enlace</button><button class="hojab no" data-h="x">Cerrar</button></div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) {
      var t = e.target.closest('[data-h]');
      if (e.target === o || (t && t.dataset.h === 'x')) {
        o.remove();
        return;
      }
      if (t && t.dataset.h === 'env') compartirEnlace();
    });
  }
  function compartirEnlace() {
    var u = enlaceFamilias();
    if (navigator.share)
      navigator
        .share({ title: 'Familias del grupo', url: u })
        .catch(function () {});
    else if (navigator.clipboard)
      navigator.clipboard.writeText(u).then(function () {
        alerta('Enlace copiado');
      });
  }
  /* administración: revisar */
  function vModerar() {
    var I = (S.data.intenciones || []).slice().sort(function (a, b) {
        return b.fecha - a.fecha;
      }),
      Pl = (S.data.planes || []).slice().sort(function (a, b) {
        return a.inicio < b.inicio ? -1 : 1;
      });
    var h = '<h2 class="lh">Intenciones (' + I.length + ')</h2>';
    h += I.length
      ? I.map(function (i) {
          return (
            '<article class="card int"><p class="tx">' +
            esc(i.texto) +
            '</p><p class="meta">' +
            (i.familia ? esc(famNombre(i.familia)) : 'Anónima') +
            ' · ' +
            hace(i.fecha) +
            ' · ' +
            (i.rezan || []).length +
            ' familias rezan</p><div class="acts"><button class="danger" data-a="borrar-int" data-id="' +
            i.id +
            '">Borrar</button></div></article>'
          );
        }).join('')
      : '<div class="empty"><p>No hay intenciones.</p></div>';
    h += '<h2 class="lh">Planes (' + Pl.length + ')</h2>';
    h += Pl.length
      ? Pl.map(function (p) {
          return tarjetaPlan(p, false);
        }).join('')
      : '<div class="empty"><p>No hay planes.</p></div>';
    return h;
  }
  /* administración: ajustes */
  function vAjustes() {
    return (
      bloqueAvisos() +
      bloqueColeCfg() +
      '<form class="card fm" data-f="grupo"><label>Nombre del grupo<input name="grupo" required maxlength="80" value="' +
      esc(S.data.grupo || '') +
      '"></label><button class="btn" type="submit">Guardar</button></form>' +
      (INDIVIDUAL ? '' : '<h2 class="lh">Claves</h2>' +
      '<form class="card fm" data-f="claves"><p class="hint">Para cambiar una clave o renovar el permiso del servidor, escribe las dos claves que quieres que valgan a partir de ahora. Las familias tendrán que entrar con la nueva.</p>' +
      '<label>Clave para las familias<input type="password" name="cf" required autocomplete="off" autocapitalize="characters"></label>' +
      '<label>Clave de administración<input type="password" name="ca" required autocomplete="off" autocapitalize="characters"></label>' +
      (DEMO
        ? ''
        : '<label>Permiso del servidor (déjalo vacío para mantener el actual)<input type="password" name="token" autocomplete="off" spellcheck="false" placeholder="Pega aquí el permiso"></label>') +
      '<button class="btn" type="submit">Guardar claves</button></form>') +
      '<h2 class="lh">Datos</h2><div class="list">' +
      (copiasIntegradas ? '' : '<a class="row" href="#" data-a="exportar"><span class="t">Descargar una copia de los datos<small>Un archivo que puedes guardar</small></span><span class="ch"></span></a>') +
      '<a class="row" href="#" data-a="salir"><span class="t">Salir de la administración en este dispositivo</span><span class="ch"></span></a></div>' +
      (DEMO || copiasIntegradas ? '' : bloqueCopias())
    );
  }
  function bloqueCopias() {
    var h =
      '<h2 class="lh">Copias de seguridad</h2><div class="card copias"><p class="hint">Cada domingo por la mañana se guarda una copia automática de todos los datos. Se conservan las 12 últimas.</p>';
    if (!S.copias)
      return (
        h +
        '<button class="btn sec" data-a="copias-ver">Ver las copias</button></div>'
      );
    if (S.copias === 'cargando')
      return h + '<p class="hint">Buscando copias…</p></div>';
    if (!S.copias.length)
      return (
        h +
        '<p class="hint"><b>Todavía no hay ninguna copia.</b> La primera se hará el próximo domingo.</p></div>'
      );
    return (
      h +
      '<div class="list">' +
      S.copias
        .map(function (c) {
          var m = /(\d{4})-(\d\d)-(\d\d)/.exec(c),
            t = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null,
            conf = S.copiaConf === c;
          return (
            '<div class="row"><span class="t">' +
            (t ? cap(fmtDia(t)) + ' de ' + t.getFullYear() : esc(c)) +
            '</span><button class="mini' +
            (conf ? ' danger on' : '') +
            '" data-a="copia-rest" data-v="' +
            esc(c) +
            '">' +
            (conf ? 'Toca otra vez para restaurar' : 'Restaurar') +
            '</button></div>'
          );
        })
        .join('') +
      '</div>' +
      (S.copiaConf
        ? '<p class="hint">Al restaurar, los datos vuelven a como estaban ese día y se pierde lo hecho después.</p>'
        : '') +
      '</div>'
    );
  }
  function verCopias() {
    if (DEMO) {
      alerta(
        'Las copias de seguridad no están disponibles en la demostración.',
      );
      return;
    }
    S.copias = 'cargando';
    pinta();
    return gh('/contents/copias', {}, S.token)
      .then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(function (L) {
        S.copias = (L || [])
          .map(function (x) {
            return x.name;
          })
          .filter(function (n) {
            return /^datos-\d{4}-\d\d-\d\d\.json$/.test(n);
          })
          .sort()
          .reverse();
        pinta();
      })
      .catch(function () {
        S.copias = null;
        pinta();
        alerta('No se han podido leer las copias.');
      });
  }
  function restaurarCopia(nombre) {
    if (DEMO || !ADMIN || !/^datos-\d{4}-\d\d-\d\d\.json$/.test(nombre)) return;
    S.copiaConf = null;
    estado('guardando');
    return ST.leer('copias/' + nombre, S.token)
      .then(function (c) {
        if (c.no || !Array.isArray(JSON.parse(c.txt)?.familias))
          throw new Error();
        return ST.leer('datos.json', S.token).then(function (r) {
          return ST.escribir(
            'datos.json',
            c.txt,
            r.sha,
            S.token,
            'Restaurar copia ' + nombre,
          );
        });
      })
      .then(function (w) {
        if (w && w.choque) throw new Error();
        S.etag = null;
        estado('ok');
        alerta('Datos restaurados.');
        return cargar(true);
      })
      .then(function () {
        pinta();
      })
      .catch(function () {
        estado('err');
        alerta('No se ha podido restaurar la copia.');
        pinta();
      });
  }
  return {
    leeFicha,
    vFamilia,
    vFamilias,
    vModerar,
    vAjustes,
    enlaceFamilias,
    verCopias,
    restaurarCopia,
    compartirEnlace,
    hojaQR,
    guardaFicha,
  };
}
