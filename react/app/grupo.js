import { cambiar } from './transiciones';
import { prepararFechas } from './fechas';
import { crearEdicionPeriodo } from './periodo.js';
import { actualizar } from '../../sincronizacion.js';
import { IC } from '../../iconos.js';
import { copiasGrupo } from './copiasGrupo.js';
import {
  autenticar,
  mensajeAcceso,
  abrirGrupo,
  servidor,
  recordar,
  resumenSesion,
  cerrarAcceso,
  llaveFicha,
  claveCopia,
  abrirAnterior,
  prepararAcceso,
  pedir,
} from './acceso.js';
import {
  ADMIN,
  DEMO,
  INDIVIDUAL,
  P,
  gh,
  get,
  set,
  del,
  normCode,
  cifra,
  descifra,
  ST,
  DM,
} from '../../almacen.js';
import { confirmarSalida } from './salida.js';
import { crearNavegacion } from './navegacion.js';
import { leerSesion, guardarSesion, borrarSesion, leerRuta, guardarRuta } from '../../sesion.js';
import {
  esc,
  nid,
  MES,
  DIA,
  hace,
  parseLocal,
  hoyStr,
  p2,
  cap,
  fmtDia,
  fmtDT,
  ymd,
  fechaLarga,
} from '../../utilidades.js';
import { crearFichas } from '../../fichas.js';
import { crearAvisos } from '../../avisos.js';
import './coches.css';
import { crearColegio } from '../../colegio.js';
import { crearActividades, diaSesion, charlasPorDia, editarCharla, responderCharla } from '../../actividades.js';
import { crearAgenda } from '../../agenda.js';
import { resumenCelebraciones, listaCelebracion } from './celebraciones.js';
import './celebraciones.css';
import { crearDirectorio } from '../../directorio.js';

var DEV = get('dev') || nid();
set('dev', DEV);
const avisoCaducidad = 'La sesión ha caducado. Vuelve a entrar con tu contraseña.';
let recuperandoSesion = false;
if (INDIVIDUAL) {
  Object.assign(ST, servidor);
  prepararAcceso(DEV, () => {
    const alAbrir = !S.data;
    revision++;
    S.data = null;
    S.fam = null;
    S.token = null;
    ['fam', 'cache', 'borr', 'vista', 'visto', 'push'].forEach(del);
    if (alAbrir) {
      // Al fallar la primera lectura aún no hay fichas en pantalla. Volver al
      // formulario sin recargar la misma sesión ni perder el motivo del rechazo.
      posicionInicial = null;
      S.cargando = false;
      S.error = recuperandoSesion ? avisoCaducidad : 'El servidor no ha aceptado la nueva sesión. Vuelve a pulsar Entrar.';
      void borrarSesion().catch(() => {});
      pinta();
      return;
    }
    // Si ya se había mostrado el grupo, descargar toda la aplicación privada.
    document.getElementById('root')?.replaceChildren();
    try { sessionStorage.setItem(P + 'caducada', '1'); } catch {}
    borrarSesion().catch(() => {}).finally(() => location.replace(location.pathname));
  });
}

/* ---------- estado ---------- */
var S = {
  data: null,
  sha: null,
  etag: null,
  token: null,
  fam: INDIVIDUAL ? null : get('fam'),
  vista: 'tablon',
  cargando: false,
  error: '',
  aviso: '',
  abierto: null,
  form: null,
};
if (DEMO && !S.token) {
  S.token = 'demo';
}

function guardarDatos() {
  if (!DEMO && S.token)
    guardarSesion(
      INDIVIDUAL ? 'individual:' + S.token : S.token,
      INDIVIDUAL ? resumenSesion() : S.data,
    );
}
function limpia(d) {
  if (INDIVIDUAL && !ADMIN) return d;
  // quita lo antiguo para que el archivo no crezca
  var ahora = Date.now();
  d.intenciones = (d.intenciones || []).filter(function (i) {
    return ahora - i.fecha < 45 * 864e5;
  });
  d.planes = (d.planes || []).filter(function (p) {
    var t = parseLocal(p.inicio);
    return !t || ahora - t.getTime() < 10 * 864e5;
  });
  d.tablon = (d.tablon || []).slice(0, 40);
  var lc = ymd(new Date(ahora - 400 * 864e5));
  d.charlas = (d.charlas || []).filter(function (c) {
    return c.ses.some((x) => diaSesion(c, x) >= lc);
  });
  d.turnosOr = (d.turnosOr || []).filter(function (t) {
    if (t.rep) return true;
    var F = fechasTurno(t);
    return F[F.length - 1] >= ymd(new Date(ahora - 3 * 864e5));
  });
  if (d.cole) {
    var lim = ymd(new Date(ahora - 8 * 864e5)),
      ay0 = ymd(new Date(ahora - 864e5)),
      cm = d.cole.cam || {};
    Object.keys(cm).forEach(function (k) {
      if (k.slice(0, 10) < lim) delete cm[k];
    });
    ['exc', 'nova', 'mov', 'solicitudes'].forEach(function (n) {
      var o = d.cole[n] || {};
      Object.keys(o).forEach(function (k) {
        if (k.slice(0, 10) < ay0) delete o[k];
      });
    });
    d.cole.ay = (d.cole.ay || []).filter(function (a) {
      return a.d >= ay0;
    });
    d.cole.tu = (d.cole.tu || []).filter(function (t) {
      return t.a.d >= ay0 || t.b.d >= ay0;
    });
    d.cole.lib = (d.cole.lib || []).filter(function (l) {
      return (l.h || l.d) >= ay0;
    });
  }
  d.encuestas = (d.encuestas || []).filter(function (e) {
    return ahora - e.fecha < (e.cerrada ? 30 : 90) * 864e5;
  });
  return d;
}
let revision = 0;
let diaLeido = hoyStr();
function editando() {
  return !!(
    S.form ||
    (S.fichaSucia && document.querySelector('form[data-f=ficha]')) ||
    document.querySelector('.pagina-grupo,.hoja,dialog[open],form[data-pendiente],main form:focus-within')
  );
}
const periodo = ADMIN ? crearEdicionPeriodo(() => navegacion?.programar()) : null;
function registrarCambio(e) {
  const f = e.target.form;
  if (!f || f.dataset.f === 'entrar') return;
  if (periodo && f.dataset.f === 'libre') periodo.leer(f);
  else if (e.type === 'input') f.dataset.pendiente = '1';
}
document.addEventListener('input', registrarCambio);
document.addEventListener('change', registrarCambio);
async function cargar(forzar = false) {
  // El servidor valida la sesión al expedir el pase. Biblioteca no necesita fichas.
  if (soloBiblioteca) return;
  // Al abrir no hay formularios del grupo que proteger. El aviso de actualización
  // o el panel Aa pueden estar abiertos al empezar o al terminar la petición.
  const inicial = INDIVIDUAL && !S.data;
  const protegerEdicion = !inicial && !forzar;
  if (!S.token || S.cargando || pendientes || (protegerEdicion && editando())) return;
  if (inicial && !forzar && S.error === 'sinconexion' && navigator.onLine === false) return;
  const inicio = revision;
  const dia = hoyStr(), cambioDia = dia !== diaLeido;
  S.cargando = true;
  try {
    let r;
    if (inicial) {
      if (S.error) {
        S.error = '';
        pinta();
      }
      r = await abrirGrupo(S.token, () => {
        if (inicio !== revision || S.error === 'reconectando') return;
        S.error = 'reconectando';
        pinta();
      });
    } else {
      r = await ST.leer('datos.json', DEMO ? null : S.token, forzar || cambioDia ? null : S.etag);
    }
    if (inicio !== revision || pendientes || (protegerEdicion && editando())) return;
    if (r.no) throw new Error('ausente');
    if (S.data && (r.igual || (!forzar && !cambioDia && S.sha === r.sha))) {
      if (S.error) {
        S.error = '';
        pinta();
      }
      estado('');
      return;
    }
    const datos = inicial ? r.datos : JSON.parse(r.txt);
    if (!Array.isArray(datos?.familias)) throw new Error('formato');
    if (INDIVIDUAL && !ADMIN) {
      if (!r.familia || !datos.familias.some((f) => f.id === r.familia))
        throw Error('Identidad no válida');
      S.fam = r.familia;
    }
    S.data = datos;
    diaLeido = dia;
    S.sha = r.sha;
    S.etag = r.etag || null;
    S.error = '';
    if (!ADMIN && S.fam && !datos.familias.some((f) => f.id === S.fam)) {
      S.fam = null;
      S.det = null;
      del('fam');
    }
    pinta();
    guardarDatos();
    recuperandoSesion = false;
    estado('');
  } catch (e) {
    if (inicio !== revision) return;
    if (inicial && S.data) {
      // Un fallo al preparar la primera pantalla tampoco debe dejar «Conectando…».
      S.data = S.sha = S.etag = null;
      S.det = S.form = posicionInicial = null;
      S.vista = 'tablon';
      S.error = 'incompleto';
      pinta();
      return;
    }
    S.error = e.permiso ? 'permiso' : 'red';
    if (inicial && !e.permiso) {
      if (navigator.onLine === false) S.error = 'sinconexion';
      else if (e.status === 403) S.error = 'permiso';
      else if (e.name === 'SyntaxError') S.error = 'incompleto';
      else if (e.status) S.error = 'servidor';
    }
    if (!S.data || (!editando() && e.permiso)) pinta();
    if (inicial) estado('');
    if (S.data && !e.permiso) estado('off');
  } finally {
    S.cargando = false;
  }
}

var cola = Promise.resolve(),
  pendientes = 0,
  estT = null;
function estado(q) {
  var el = document.querySelector('.est');
  if (!el) return;
  clearTimeout(estT);
  const sinRed = !navigator.onLine && !DEMO && S.error !== 'sinconexion';
  if (!q) q = sinRed ? 'off' : pendientes ? 'guardando' : '';
  var tx =
    {
      guardando: 'Guardando…',
      ok: 'Guardado',
      off: 'Sin conexión',
      err: 'No se ha guardado',
    }[q] || '';
  el.textContent = tx;
  el.className = 'est' + (q ? ' on ' + q : '');
  if (q === 'ok')
    estT = setTimeout(function () {
      estado('');
    }, 2200);
}
window.addEventListener('online', function () {
  estado('');
  cargar();
});
window.addEventListener('offline', function () {
  estado('');
});
function cambia(fn, msg, soloRemoto) {
  if (restaurando) return Promise.resolve(false);
  if (!DEMO && !navigator.onLine) {
    estado('off');
    alerta('Sin conexión: no se ha guardado. Vuelve a intentarlo cuando tengas internet.');
    return Promise.resolve(false);
  }
  // 1) se ve el cambio al instante
  if (S.data && !soloRemoto) {
    var copia = JSON.parse(JSON.stringify(S.data));
    if (fn(copia) === false) return Promise.resolve(false);
    S.data = limpia(copia);
    pinta();
  }
  // 2) se guarda por detrás, de uno en uno
  revision++;
  pendientes++;
  estado('guardando');
  const hecho = cola
    .then(() => actualizar(ST, DEMO ? null : S.token, fn, limpia, msg))
    .then(
      (res) => {
        pendientes--;
        if (!pendientes) {
          S.data = res.d;
          S.sha = res.sha;
          S.etag = null;
          S.error = '';
          guardarDatos();
          pinta();
          estado(res.cancelado ? '' : 'ok');
        }
        if (res.cancelado)
          alerta('Otra persona ha cambiado esta información. Revisa la versión actual.');
        return !res.cancelado;
      },
      (e) => {
        pendientes--;
        S.etag = null;
        estado('err');
        if (!pendientes) cargar(true);
        alerta(
          e.aviso ||
            (e.permiso
              ? 'El permiso para guardar ha caducado o no es válido. ' +
                (ADMIN ? 'Renuévalo en Ajustes.' : 'Avisa a quien organiza el grupo.')
              : 'No se ha podido guardar. Inténtalo de nuevo.'),
        );
        return false;
      },
    );
  cola = hecho.catch(function () {});
  return hecho;
}
var avisoT = null,
  undoT = null,
  undoFn = null;
function conDeshacer(texto, fn) {
  if (!DEMO && !navigator.onLine) {
    estado('off');
    alerta('Conéctate antes de hacer cambios.');
    return;
  }

  if (undoFn) undoFn.commit();
  var antes = JSON.stringify(S.data),
    copia = JSON.parse(antes);
  if (fn(copia) === false) return;
  pendientes++;
  S.data = limpia(copia);
  pinta();
  var hecho = false,
    u = {
      commit: function () {
        if (hecho) return;
        hecho = true;
        clearTimeout(undoT);
        undoFn = null;
        quitaToast();
        pendientes--;
        cambia(fn, null, true);
      },
      undo: function () {
        if (hecho) return;
        hecho = true;
        clearTimeout(undoT);
        undoFn = null;
        quitaToast();
        pendientes--;
        S.data = JSON.parse(antes);
        pinta();
      },
    };
  undoFn = u;
  undoT = setTimeout(u.commit, 6000);
  var el = document.querySelector('body>.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  clearTimeout(avisoT);
  el.classList.add('conundo');
  el.innerHTML =
    '<span>' + esc(texto) + '</span><button type="button" class="undo">Deshacer</button>';
  el.querySelector('.undo').onclick = function () {
    u.undo();
  };
}
function quitaToast() {
  var el = document.querySelector('body>.toast');
  if (el) el.remove();
}
window.addEventListener('pagehide', function () {
  if (undoFn) undoFn.commit();
});
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden' && undoFn) undoFn.commit();
});
function alerta(t) {
  var el = document.querySelector('body>.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  if (undoFn) undoFn.commit();
  el = document.querySelector('body>.toast') || el;
  if (!el.parentNode) {
    document.body.appendChild(el);
  }
  el.classList.remove('conundo');
  el.textContent = t;
  clearTimeout(avisoT);
  avisoT = setTimeout(function () {
    el.remove();
  }, 4500);
}

var TABS = ADMIN
  ? [
      ['tablon', 'Inicio', IC.ini],
      ['familias', 'Familias', IC.fams],
      ['moderar', 'Revisar', IC.mod],
      ['ajustes', 'Ajustes', IC.aj],
    ]
  : [
      ['tablon', 'Inicio', IC.ini],
      ['oracion', 'Oración', IC.ora],
      ['charlas', 'Charlas', IC.charla],
      ['planes', 'Planes', IC.plan],
      ['familia', 'Mi familia', IC.casa],
    ];
var TIT = {
  charlas: 'Charlas',
  tablon: 'Inicio',
  det: 'Detalle',
  oracion: 'Oración',
  planes: 'Planes',
  familia: 'Mi familia',
  agenda: 'Agenda',
  familias: 'Familias',
  moderar: 'Revisar',
  ajustes: 'Ajustes',
};

/* ---------- pintar ---------- */
const desdeTienda = INDIVIDUAL && !ADMIN && (location.pathname.endsWith('/tienda.html') || location.pathname.endsWith('/biblioteca.html'));
let retomada = false, posicionInicial;
const soloBiblioteca = desdeTienda && !DEMO && location.pathname.endsWith('/biblioteca.html');
const navegacion = desdeTienda ? null : crearNavegacion(S, {
  secciones: TABS.map(([id]) => id),
  mostrar: pinta,
  guardar(ruta) {
    if (DEMO) return set('vista', JSON.stringify(ruta));
    if (S.form === 'charla' && BORR['charla:']) ruta.charla = BORR['charla:'];
    if (periodo?.borrador()) ruta.sinColegio = periodo.borrador();
    guardarRuta(S.token, ruta);
  },
});
let main, publicar;
let version = 0;
function famNombre(id) {
  var f = ((S.data && S.data.familias) || []).filter(function (x) {
    return x.id === id;
  })[0];
  return f ? f.nombre : '';
}
function pinta(destinoY) {
  if (!publicar) return;
  reiniciarNinos();
  sincronizaFichas();
  var ff = document.querySelector('form[data-f=ficha]');
  if (ff && S.fichaSucia && !S.fichaNoLeer) S.fichaEd = leeFicha(ff);
  S.fichaNoLeer = false;

  let y = window.scrollY;
  const data = S.data;
  const inside = Boolean(S.token && data && (ADMIN || S.fam));
  if (inside && navegacion && !retomada) {
    retomada = true;
    y = navegacion.iniciar(posicionInicial) || 0;
    if (S.form === 'charla' && posicionInicial?.charla) BORR['charla:'] = posicionInicial.charla;
    periodo?.recuperar(posicionInicial?.sinColegio);
    posicionInicial = null;
  } else if (!inside && retomada) {
    navegacion.reiniciar();
    retomada = false;
  }
  const view = !S.token
    ? 'acceso'
    : !data
      ? 'cargando'
      : !inside
        ? 'elegir'
        : S.det
          ? 'detalle'
          : S.vista;
  const sections = {
    tablon: vTablon,
    oracion: vOracion,
    charlas: vCharlas,
    planes: vPlanes,
    agenda: vAgenda,
    familia: vFamilia,
    familias: vFamilias,
    moderar: vModerar,
    ajustes: vAjustes,
  };
  const html = inside && !desdeTienda ? (S.det ? vDet() : (sections[S.vista] || vTablon)()) : '';
  if (inside && !desdeTienda) {
    FORMV[S.vista] = S.form;
    navegacion.registrar(y);
    iniciaVisto();
    if (!ADMIN && ['tablon', 'oracion', 'planes'].includes(S.vista)) marcarVisto(S.vista);
  }
  const title = S.det
    ? {
        aviso: 'Aviso',
        enc: 'Encuesta',
        plan: 'Plan',
        agenda: 'Agenda',
        cumples: 'Cumpleaños',
        bodas: 'Aniversarios de boda',
        charla: 'Charla',
        plaza: 'Plaza de coche',
        cdia: 'Colegio',
        coche: 'Coche',
        pedir: 'Pedir ayuda',
        ayuda: 'Colegio',
        turno: 'Cambiar turno',
        'turno-v': 'Colegio',
      }[S.det.t] || 'Detalle'
    : TIT[S.vista];

  // El estado de autenticación y los datos del grupo se quedan en el controlador.
  // La vista solo recibe lo que debe mostrar, nunca la credencial de GitHub.
  publicar({
    view,
    title,
    inside,
    section: S.vista,
    sub: ADMIN ? 'Administración' : famNombre(S.fam),
    group: data?.grupo || 'Familias',
    day: fechaLarga(),
    families:
      view === 'elegir' || (ADMIN && inside && ['familias', 'ajustes'].includes(view))
        ? (data.familias || []).map(({ id, nombre }) => ({ id, nombre }))
        : [],
    school: inside && !ADMIN && coleOn(),
    tabs: TABS.map(([id, label, svg]) => ({
      id,
      label,
      svg,
      count: inside && !ADMIN && id !== S.vista ? cuentaNuevos(id) : 0,
    })),
    html,
    form: inside ? S.form : null,
    error: S.error,
    version: ++version,
  });
  main = document.getElementById('contenido');
  ponBorradores();
  teclados();
  periodo?.montar(main.querySelector('form[data-f=libre]'));
  prepararFechas(main);
  window.scrollTo(0, Number.isFinite(destinoY) ? destinoY : y);
}
/* ---------- ayudas de fecha, calendario y compartir ---------- */

function evPlan(p) {
  var t = parseLocal(p.inicio);
  if (!t) return null;
  var f = new Date(t.getTime());
  var m = /^(\d\d):(\d\d)$/.exec(p.fin || '');
  if (m) {
    f.setHours(+m[1], +m[2]);
    if (f <= t) f = new Date(t.getTime() + 2 * 36e5);
  } else f = new Date(t.getTime() + 2 * 36e5);
  return {
    id: p.id,
    titulo: p.titulo,
    inicio: t,
    fin: f,
    lugar: p.donde,
    desc: [p.que, 'Adulto responsable: ' + (p.adulto || ''), p.llevar ? 'Llevar: ' + p.llevar : '']
      .filter(Boolean)
      .join('\n'),
  };
}
function evAviso(a) {
  var t = parseLocal(a.cuando);
  if (!t) return null;
  return {
    id: a.id,
    titulo: a.titulo,
    inicio: t,
    fin: new Date(t.getTime() + 2 * 36e5),
    lugar: a.lugar || '',
    desc: a.texto || '',
  };
}
function compartirTexto(txt) {
  var u = enlaceFamilias(),
    full = txt + '\n' + u;
  if (navigator.share) navigator.share({ text: full }).catch(function () {});
  else
    window.open('https://wa.me/?text=' + encodeURIComponent(full), '_blank', 'noopener,noreferrer');
}
function botonesEv(tipo, id) {
  return (
    '<div class="acts"><button data-a="share" data-t="' +
    tipo +
    '" data-id="' +
    id +
    '">' +
    IC.share +
    'Compartir</button></div>'
  );
}

/* ---------- novedades (puntitos) ---------- */
var VISTO = {};
try {
  VISTO = JSON.parse(get('visto') || '{}') || {};
} catch (e) {
  VISTO = {};
}
var PREV = {};
function marcaT(x) {
  return Math.max(x.fecha || 0, x.mod || 0);
}
function listaDe(tab) {
  if (!S.data) return [];
  return tab === 'tablon'
    ? (S.data.tablon || []).concat(S.data.encuestas || [])
    : tab === 'oracion'
      ? (S.data.intenciones || []).concat(S.data.turnosOr || [])
      : tab === 'charlas'
        ? S.data.charlas || []
        : tab === 'planes'
          ? S.data.planes || []
          : [];
}
function esNuevo(x, tab) {
  var v = tab in PREV ? PREV[tab] : VISTO[tab];
  return !!v && marcaT(x) > v && x.autor !== DEV;
}
function cuentaNuevos(tab) {
  var v = VISTO[tab];
  if (!v) return 0;
  return listaDe(tab).filter(function (x) {
    return marcaT(x) > v && x.autor !== DEV;
  }).length;
}
function maxT(tab) {
  var m = 0;
  listaDe(tab).forEach(function (x) {
    m = Math.max(m, marcaT(x));
  });
  return m;
}
function marcarVisto(tab) {
  if (!(tab in PREV)) PREV[tab] = VISTO[tab] || Date.now();
  const marca = Math.max(VISTO[tab] || 0, maxT(tab));
  if (VISTO[tab] === marca) return;
  VISTO[tab] = marca;
  set('visto', JSON.stringify(VISTO));
}
function iniciaVisto() {
  if (!get('visto') && S.data) {
    ['tablon', 'oracion', 'planes'].forEach(function (t) {
      VISTO[t] = Math.max(1, maxT(t));
    });
    set('visto', JSON.stringify(VISTO));
  }
}

/* ---------- tablón ---------- */
function futuroAv(t) {
  return !t.cuando || t.cuando.slice(0, 10) >= hoyStr();
}
function pendientesFam() {
  var P = [],
    hs = hoyStr();
  (S.data.tablon || []).forEach(function (t) {
    if (!t.cuando || t.cuando.slice(0, 10) < hs) return;
    if (t.asistencia && !(t.asis && t.asis[S.fam]))
      P.push({
        ic: IC.ok,
        t: 'Decir si vais',
        s: esc(t.titulo) + ' · ' + fmtDT(t.cuando),
        det: ['aviso', t.id],
      });
    var lib = (t.tareas || []).filter(function (x) {
      return !x.f;
    });
    if (lib.length)
      P.push({
        ic: IC.lista,
        t: lib.length === 1 ? 'Una tarea sin cubrir' : lib.length + ' tareas sin cubrir',
        s:
          esc(
            lib
              .map(function (x) {
                return x.t;
              })
              .join(', '),
          ) +
          ' · ' +
          esc(t.titulo),
        det: ['aviso', t.id],
      });
  });
  (S.data.encuestas || []).forEach(function (e) {
    if (e.cerrada || (e.votos && S.fam in e.votos)) return;
    P.push({
      ic: IC.enc,
      t: 'Votar: ' + esc(e.preg),
      s:
        'Han votado ' +
        Object.keys(e.votos || {}).length +
        ' de ' +
        (S.data.familias || []).length +
        ' familias',
      det: ['enc', e.id],
    });
  });
  proximos().forEach(function (p) {
    if (p.familia === S.fam || (p.apuntados && p.apuntados[S.fam] > 0) || (p.nov && p.nov[S.fam]))
      return;
    var H = miembros(S.fam).filter(function (x) {
      return x.r === 'h';
    });
    if (
      H.length &&
      !H.some(function (x) {
        var e = edad(x.f);
        return e === null || (e >= p.edadMin && e <= p.edadMax);
      })
    )
      return;
    P.push({
      ic: IC.plan,
      t: 'Decir si vais',
      s: esc(p.titulo) + ' · ' + fmtDT(p.inicio),
      det: ['plan', p.id],
    });
  });
  P.push(...pendientesCharlas());
  pendientesCole(P);
  return P;
}
function filaDet(x) {
  if (x.cole)
    return (
      '<button class="row rowb pend" data-a="cviaje" data-d="' +
      x.cole[0] +
      '" data-s="' +
      x.cole[1] +
      '"><span class="pic">' +
      x.ic +
      '</span><span class="t">' +
      x.t +
      '<small>' +
      x.s +
      '</small></span><span class="ch"></span></button>'
    );
  return (
    '<button class="row rowb pend" data-a="det" data-t="' +
    x.det[0] +
    '" data-id="' +
    x.det[1] +
    (x.det[2] ? '" data-d="' + x.det[2] : '') +
    '"><span class="pic">' +
    x.ic +
    '</span><span class="t">' +
    x.t +
    '<small>' +
    x.s +
    '</small></span><span class="ch"></span></button>'
  );
}
function chipsAviso(t) {
  var c = [];
  if (t.asistencia) {
    var A = t.asis || {},
      van = Object.keys(A).filter(function (k) {
        return A[k] && !A[k].no && (A[k].a || A[k].n);
      }).length;
    c.push(['', van === 1 ? 'Va 1 familia' : 'Van ' + van + ' familias']);
    if (!ADMIN && S.fam && futuroAv(t)) {
      var m = A[S.fam];
      c.push(
        m
          ? m.no
            ? ['', 'No vais']
            : ['ok', 'Vais: ' + (m.a || 0) + ' + ' + (m.n || 0)]
          : ['no', 'Sin confirmar'],
      );
    }
    if (ADMIN) {
      var sin = (S.data.familias || []).filter(function (f) {
        return !A[f.id];
      }).length;
      if (sin) c.push(['no', sin + ' sin responder']);
    }
  }
  if (t.tareas && t.tareas.length) {
    var h = t.tareas.filter(function (x) {
      return x.f;
    }).length;
    c.push([h < t.tareas.length ? 'no' : '', 'Tareas ' + h + '/' + t.tareas.length]);
    var mias = t.tareas.filter(function (x) {
      return !ADMIN && x.f === S.fam;
    });
    if (mias.length)
      c.push([
        'ok',
        'Os encargáis: ' +
          mias
            .map(function (x) {
              return x.t;
            })
            .join(', '),
      ]);
  }
  return c.length
    ? '<span class="chips">' +
        c
          .map(function (x) {
            return '<span class="chip ' + x[0] + '">' + esc(x[1]) + '</span>';
          })
          .join('') +
        '</span>'
    : '';
}
function tarjetaCorta(t) {
  var et = etiquetaAviso(t);
  return (
    '<button class="card corta' +
    (t.fijado ? ' fij' : '') +
    (esNuevo(t, 'tablon') ? ' nuevo' : '') +
    '" data-a="det" data-t="aviso" data-id="' +
    t.id +
    '">' +
    (t.fijado || et
      ? '<span class="pinb">' +
        (t.fijado ? IC.pin : '') +
        [et, t.fijado ? 'Importante' : ''].filter(Boolean).join(' · ') +
        '</span>'
      : '') +
    '<span class="ct">' +
    esc(t.titulo) +
    '</span>' +
    (t.cuando || t.lugar
      ? '<span class="cw">' +
        [t.cuando ? fmtDT(t.cuando) : '', esc(t.lugar || '')].filter(Boolean).join(' · ') +
        '</span>'
      : '') +
    (!t.cuando && t.texto
      ? '<span class="cx">' +
        esc(t.texto.slice(0, 120)) +
        (t.texto.length > 120 ? '…' : '') +
        '</span>'
      : '') +
    chipsAviso(t) +
    '</button>'
  );
}
function filaEnc(e) {
  var n = Object.keys(e.votos || {}).length,
    mio = !ADMIN && S.fam && e.votos && S.fam in e.votos;
  return (
    '<button class="row rowb' +
    (esNuevo(e, 'tablon') ? ' nuevo' : '') +
    '" data-a="det" data-t="enc" data-id="' +
    e.id +
    '"><span class="t">' +
    esc(e.preg) +
    '<small>' +
    (e.cerrada ? 'Cerrada · ' : '') +
    'Han votado ' +
    n +
    ' de ' +
    (S.data.familias || []).length +
    (ADMIN || e.cerrada ? '' : mio ? ' · Ya habéis votado' : ' · Falta vuestro voto') +
    '</small></span><span class="ch"></span></button>'
  );
}
function vTablon() {
  var L = (S.data.tablon || []).slice().sort(function (a, b) {
    return (b.fijado ? 1 : 0) - (a.fijado ? 1 : 0) || b.fecha - a.fecha;
  });
  var E = (S.data.encuestas || []).slice().sort(function (a, b) {
    return (a.cerrada ? 1 : 0) - (b.cerrada ? 1 : 0) || b.fecha - a.fecha;
  });

  var h = bannerAvisos();
  if (ADMIN) return h + felicitacionHoy() + inicioAdmin(L, E);
  const ev = eventosAgenda(), hs = hoyStr();
  h += resumenCelebraciones(ev, hs);
  h += bloqueColeHoy();
  var P = pendientesFam();
  h +=
    '<h2 class="lh">Pendiente para vosotros' +
    (P.length ? ' · ' + P.length : '') +
    '</h2>' +
    (P.length
      ? '<div class="list">' + P.map(filaDet).join('') + '</div>'
      : '<div class="card todo"><span class="pic">' +
        IC.ok +
        '</span>Nada pendiente por ahora</div>');
  var Fj = L.filter(function (t) {
      return t.fijado;
    }),
    Ot = L.filter(function (t) {
      return !t.fijado;
    });
  if (Fj.length) {
    h += '<h2 class="lh">Lo importante</h2>';
    Fj.forEach(function (t) {
      h += tarjetaCorta(t);
    });
  }
  if (Ot.length) {
    var mx = S.todosAv ? Ot.length : 3;
    h += '<h2 class="lh">Avisos · ' + Ot.length + '</h2>';
    Ot.slice(0, mx).forEach(function (t) {
      h += tarjetaCorta(t);
    });
    if (Ot.length > mx)
      h +=
        '<p class="foot"><a href="#" data-a="todos-av">Ver todos los avisos · ' +
        Ot.length +
        '</a></p>';
  }
  if (!L.length)
    h +=
      '<div class="empty"><b>Sin avisos por ahora</b><p>Aquí aparecerán los avisos, encuentros y charlas del grupo.</p></div>';
  h += '<h2 class="lh">Encuestas</h2>' + formEncuesta();
  if (E.length)
    h +=
      '<div class="list">' +
      E.slice(0, S.todasEnc ? E.length : 4)
        .map(filaEnc)
        .join('') +
      '</div>' +
      (E.length > 4 && !S.todasEnc
        ? '<p class="foot"><a href="#" data-a="todas-enc">Ver todas · ' + E.length + '</a></p>'
        : '');
  else if (S.form !== 'encuesta')
    h += '<p class="hint enc0">Para decidir entre todos un día, un sitio o lo que haga falta.</p>';
  var filas = '',
    n = 0;
  var hd = new Date(),
    lim = function (dias) {
      return ymd(new Date(hd.getFullYear(), hd.getMonth(), hd.getDate() + dias));
    },
    k60 = lim(60),
    k30 = lim(30);
  Object.keys(ev)
    .filter(function (k) {
      return k >= hs && k <= k60;
    })
    .sort()
    .forEach(function (k) {
      ev[k].forEach(function (e) {
        if ((e.t === 'c' || e.t === 'b') && (k === hs || k > k30)) return;
        if (n < 5) {
          filas += filaAgenda(k, e);
          n++;
        }
      });
    });
  h +=
    '<h2 class="lh">Próximamente</h2>' +
    (filas
      ? '<div class="list">' +
        filas +
        '</div><p class="foot"><a href="#" data-a="det" data-t="agenda">Ver el calendario</a></p>'
      : '<div class="empty"><p>No hay nada previsto.</p><button class="btn" data-a="ir" data-v="planes">Ver o proponer planes</button></div>');
  return h;
}
function inicioAdmin(L, E) {
  var h = '',
    hs = hoyStr(),
    pr = L.filter(function (t) {
      return t.cuando && t.cuando.slice(0, 10) >= hs;
    }).sort(function (a, b) {
      return a.cuando < b.cuando ? -1 : 1;
    })[0];
  if (pr) {
    var A = pr.asis || {},
      van = Object.keys(A).filter(function (k) {
        return A[k] && !A[k].no && (A[k].a || A[k].n);
      }),
      sinF = (S.data.familias || []).filter(function (f) {
        return !A[f.id];
      }),
      tl = pr.tareas || [],
      th = tl.filter(function (x) {
        return x.f;
      }).length,
      libres = tl.filter(function (x) {
        return !x.f;
      });
    h +=
      '<h2 class="lh">Próximo encuentro</h2><div class="card resum"><p class="ct">' +
      esc(pr.titulo) +
      '</p><p class="cw">' +
      [fmtDT(pr.cuando), esc(pr.lugar || '')].filter(Boolean).join(' · ') +
      '</p>' +
      (pr.asistencia || tl.length
        ? '<div class="stats">' +
          (pr.asistencia
            ? '<span><b>' +
              van.length +
              '</b>van</span><span class="' +
              (sinF.length ? 'no' : '') +
              '"><b>' +
              sinF.length +
              '</b>sin responder</span>'
            : '') +
          (tl.length
            ? '<span class="' +
              (libres.length ? 'no' : '') +
              '"><b>' +
              th +
              '/' +
              tl.length +
              '</b>tareas</span>'
            : '') +
          '</div>'
        : '') +
      (pr.asistencia && sinF.length
        ? '<p class="hint">Sin responder: ' +
          sinF
            .map(function (f) {
              return esc(f.nombre);
            })
            .join(', ') +
          '</p>'
        : '') +
      (libres.length
        ? '<p class="hint">Tareas libres: ' +
          libres
            .map(function (x) {
              return esc(x.t);
            })
            .join(', ') +
          '</p>'
        : '') +
      '<div class="acts"><button data-a="det" data-t="aviso" data-id="' +
      pr.id +
      '">Ver ficha</button><button data-a="form" data-v="aviso:' +
      pr.id +
      '">Editar</button></div></div>';
  }
  var fA = formTablon(),
    fE = formEncuesta();
  if (S.form === 'aviso' || (S.form || '').indexOf('aviso:') === 0) h += fA;
  else if (S.form === 'encuesta') h += fE;
  else if (S.form === 'charla' || (S.form || '').indexOf('charla:') === 0)
    h += formCharla(S.form === 'charla' ? null : porId(S.data.charlas, S.form.slice(7)));
  else if (S.form === 'turnoor') h += formTurnoOr();
  else
    h +=
      '<h2 class="lh">Crear</h2><div class="crear"><button class="btn add" data-a="nueva-familia">' +
      IC.fams +
      'Nueva familia</button>' +
      fE +
      '<button class="btn add sec" data-a="form" data-v="charla">' +
      IC.mas +
      'Nueva charla</button><button class="btn add sec" data-a="form" data-v="turnoor">' +
      IC.mas +
      'Nuevo turno</button></div>';
  var CP = charlasProx();
  if (CP.length) {
    h += '<h2 class="lh">Próximas charlas · ' + CP.length + '</h2>';
    CP.forEach(function (c) {
      h += tarjetaCharla(c);
    });
  }
  var TV = turnosVivos();
  if (TV.length) {
    h += '<h2 class="lh">Turnos de oración · ' + TV.length + '</h2>';
    TV.forEach(function (t) {
      h += tarjetaTurnoOr(t);
    });
  }
  var ab = E.filter(function (e) {
    return !e.cerrada;
  });
  h +=
    '<h2 class="lh">Encuestas' +
    (ab.length ? ' abiertas · ' + ab.length : '') +
    '</h2>' +
    (E.length
      ? '<div class="list">' + E.map(filaEnc).join('') + '</div>'
      : '<p class="hint enc0">Ninguna encuesta.</p>');
  h +=
    '<h2 class="lh">Avisos publicados · ' +
    L.length +
    '</h2>' +
    (L.length
      ? '<div class="list">' +
        L.map(function (t) {
          return (
            '<button class="row rowb" data-a="det" data-t="aviso" data-id="' +
            t.id +
            '"><span class="t">' +
            esc(t.titulo) +
            '<small>' +
            [t.fijado ? 'Fijado arriba' : '', etiquetaAviso(t), t.cuando ? fmtDT(t.cuando) : '']
              .filter(Boolean)
              .join(' · ') +
            '</small></span><span class="ch"></span></button>'
          );
        }).join('') +
        '</div>'
      : '<div class="empty"><b>Ningún aviso</b><p>Publica el primero con «Nuevo aviso».</p></div>');
  return h;
}
function felicitacionHoy() {
  var hoy = new Date(),
    md = p2(hoy.getMonth() + 1) + '-' + p2(hoy.getDate()),
    F = [];
  (S.data.familias || []).forEach(function (f) {
    if (f.boda === md) F.push('Hoy es el aniversario de boda de <b>' + esc(f.nombre) + '</b>');
  });
  (S.data.familias || []).forEach(function (f) {
    miembros(f.id).forEach(function (m) {
      if ((m.f || '').slice(5) === md) {
        var e = m.r === 'h' ? edad(m.f) : null;
        F.push(
          e !== null
            ? 'Hoy cumple ' + e + ' años <b>' + esc(m.n) + '</b>'
            : 'Hoy es el cumpleaños de <b>' + esc(m.n) + '</b>',
        );
      }
    });
  });
  return F.map(function (x) {
    return '<div class="felic">' + IC.anillo + '<span>' + x + '</span></div>';
  }).join('');
}
function vDet() {
  var d = S.det;
  if (S.form?.startsWith('charla:')) {
    const original = porId(S.data.charlas, S.form.slice(7));
    if (original) return formCharla(original);
  }
  if (d.t === 'plaza') return vPlaza(d);
  if (d.t === 'agenda') return vAgenda();
  if (d.t === 'cumples' || d.t === 'bodas') return listaCelebracion(d.t, eventosAgenda(), hoyStr());
  if (d.t === 'charla') {
    var cx = porId(S.data.charlas, d.id);
    if (cx) return tarjetaCharla(charlasPorDia(cx).find((c) => c.dia === d.dia) || cx);
    S.det = null;
    return vCharlas();
  }
  if (/^(cdia|coche|pedir|turno|turno-v|ayuda)$/.test(d.t)) {
    S.det = null;
    return S.vista === 'planes' ? vPlanes() : vTablon();
  }
  var x =
    d.t === 'aviso'
      ? porId(S.data.tablon, d.id)
      : d.t === 'enc'
        ? porId(S.data.encuestas, d.id)
        : porId(S.data.planes, d.id);
  if (!x) {
    S.det = null;
    return (
      {
        tablon: vTablon,
        oracion: vOracion,
        charlas: vCharlas,
        planes: vPlanes,
        agenda: vAgenda,
        familia: vFamilia,
        familias: vFamilias,
        moderar: vModerar,
        ajustes: vAjustes,
      }[S.vista] || vTablon
    )();
  }
  if (d.t === 'aviso') {
    if (ADMIN && S.form === 'aviso:' + x.id) return formTablon();
    if (!ADMIN) marcarVistoItem(x);
    return tarjetaAviso(x);
  }
  if (d.t === 'enc') return tarjetaEncuesta(x);
  return tarjetaPlan(x, false);
}
function marcarVistoItem(x) {}
function tarjetaAviso(t) {
  var et = etiquetaAviso(t);
  var h =
    '<article class="card aviso' +
    (t.fijado ? ' fij' : '') +
    (esNuevo(t, 'tablon') ? ' nuevo' : '') +
    '">' +
    (t.fijado || et
      ? '<span class="pinb">' +
        (t.fijado ? IC.pin : '') +
        [et, t.fijado ? 'Importante' : ''].filter(Boolean).join(' · ') +
        '</span>'
      : '') +
    '<h2>' +
    esc(t.titulo) +
    '</h2>' +
    (t.cuando ? '<p class="when">' + fmtDT(t.cuando) + '</p>' : '') +
    (t.lugar ? '<p class="where">' + esc(t.lugar) + '</p>' : '') +
    (t.tipo === 'charla' && t.ponente ? '<p class="where">La da ' + esc(t.ponente) + '</p>' : '') +
    (t.texto ? '<p class="tx">' + esc(t.texto).replace(/\n/g, '<br>') + '</p>' : '') +
    '<p class="meta">' +
    hace(t.fecha) +
    '</p>';
  if (t.asistencia) h += bloqueAsistencia(t);
  if (t.tareas && t.tareas.length) h += bloqueTareas(t);
  h += botonesEv('aviso', t.id);
  if (ADMIN)
    h +=
      '<div class="acts"><button data-a="form" data-v="aviso:' +
      t.id +
      '">Editar</button><button data-a="fijar" data-id="' +
      t.id +
      '">' +
      (t.fijado ? 'Quitar de arriba' : 'Fijar arriba') +
      '</button><button class="danger" data-a="borrar-aviso" data-id="' +
      t.id +
      '">Borrar</button></div>';
  return h + '</article>';
}
function etiquetaAviso(t) {
  if (t.tipo === 'charla')
    return (
      'Charla · ' +
      ({
        adultos: 'Para adultos',
        jovenes: 'Para jóvenes',
        todos: 'Para todos',
      }[t.publico] || 'Para adultos')
    );
  if (t.tipo === 'encuentro') return 'Encuentro';
  return '';
}
function bloqueTareas(t) {
  var hechas = t.tareas.filter(function (x) {
    return x.f;
  }).length;
  var h =
    '<div class="tareas"><p class="who">Tareas · ' +
    hechas +
    ' de ' +
    t.tareas.length +
    ' cubiertas</p><div class="trl">';
  t.tareas.forEach(function (x, i) {
    var mia = !ADMIN && S.fam && x.f === S.fam,
      quien = x.f ? esc(famNombre(x.f) || 'Una familia') : '';
    h +=
      '<div class="tr' +
      (x.f ? ' ok' : '') +
      (mia ? ' mia' : '') +
      '"><span class="tt">' +
      esc(x.t) +
      '<small>' +
      (x.f ? (mia ? 'Os encargáis vosotros' : quien) : 'Sin asignar') +
      '</small></span>';
    if (!ADMIN && S.fam) {
      if (mia)
        h +=
          '<button class="mini" data-a="tarea" data-id="' +
          t.id +
          '" data-i="' +
          i +
          '">Dejarla</button>';
      else if (!x.f)
        h +=
          '<button class="mini on" data-a="tarea" data-id="' +
          t.id +
          '" data-i="' +
          i +
          '">Me encargo</button>';
    }
    if (ADMIN && x.f)
      h +=
        '<button class="mini" data-a="tarea-libre" data-id="' +
        t.id +
        '" data-i="' +
        i +
        '">Liberar</button>';
    h += '</div>';
  });
  return h + '</div></div>';
}
function formEncuesta() {
  if (S.form !== 'encuesta')
    return (
      '<button class="btn add sec" data-a="form" data-v="encuesta">' +
      IC.mas +
      'Nueva encuesta</button>'
    );
  return (
    '<form class="card fm" data-f="encuesta"><h2>Nueva encuesta</h2>' +
    '<label>Pregunta<input name="preg" required maxlength="120" placeholder="¿Qué día os viene mejor para…?"></label>' +
    '<label>Opciones<textarea name="ops" rows="4" required maxlength="400" placeholder="Viernes 18&#10;Sábado 19&#10;Domingo 20"></textarea></label>' +
    '<p class="hint">Una opción por línea, entre 2 y 8. Cada familia vota una y puede cambiar su voto.</p>' +
    '<div class="acts"><button class="btn" type="submit">Publicar</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
  );
}
function tarjetaEncuesta(e) {
  var votos = e.votos || {},
    total = Object.keys(votos).length,
    cuenta = e.ops.map(function () {
      return 0;
    }),
    quien = e.ops.map(function () {
      return [];
    });
  Object.keys(votos).forEach(function (k) {
    var i = votos[k];
    if (i >= 0 && i < e.ops.length) {
      cuenta[i]++;
      quien[i].push(famNombre(k) || 'Familia');
    }
  });
  var mx = Math.max.apply(null, cuenta.concat([0])),
    mio = !ADMIN && S.fam && S.fam in votos ? votos[S.fam] : -1,
    puede = !ADMIN && S.fam && !e.cerrada;
  var h =
    '<article class="card enc' +
    (e.cerrada ? ' cerr' : '') +
    (esNuevo(e, 'tablon') ? ' nuevo' : '') +
    '"><span class="pinb">' +
    IC.enc +
    (e.cerrada ? 'Encuesta cerrada' : 'Encuesta') +
    '</span><h2>' +
    esc(e.preg) +
    '</h2><div class="ops">';
  e.ops.forEach(function (o, i) {
    var pc = total ? Math.round((100 * cuenta[i]) / total) : 0,
      gana = e.cerrada && mx > 0 && cuenta[i] === mx;
    h +=
      (puede
        ? '<button class="op' +
          (mio === i ? ' mia' : '') +
          (gana ? ' gana' : '') +
          '" data-a="votar" data-id="' +
          e.id +
          '" data-i="' +
          i +
          '">'
        : '<div class="op' + (mio === i ? ' mia' : '') + (gana ? ' gana' : '') + '">') +
      '<span class="bar" style="width:' +
      pc +
      '%"></span><span class="ot">' +
      (mio === i ? IC.ok : '') +
      esc(o) +
      '</span><span class="on">' +
      cuenta[i] +
      '</span>' +
      (quien[i].length ? '<small class="of">' + quien[i].map(esc).join(', ') + '</small>' : '') +
      (puede ? '</button>' : '</div>');
  });
  h +=
    '</div><p class="meta">' +
    (total
      ? total + (total === 1 ? ' familia ha votado' : ' familias han votado')
      : 'Aún no ha votado nadie') +
    ' · ' +
    (e.familia ? esc(famNombre(e.familia)) + ' · ' : '') +
    hace(e.fecha) +
    '</p>';
  if (ADMIN) {
    var sin = (S.data.familias || [])
      .filter(function (f) {
        return !(f.id in votos);
      })
      .map(function (f) {
        return esc(f.nombre);
      });
    if (sin.length && !e.cerrada) h += '<p class="whof">Sin votar: ' + sin.join(', ') + '</p>';
  }
  if (ADMIN || (S.fam && e.familia === S.fam))
    h +=
      '<div class="acts"><button data-a="enc-cerrar" data-id="' +
      e.id +
      '">' +
      (e.cerrada ? 'Reabrir' : 'Cerrar la encuesta') +
      '</button><button class="danger" data-a="enc-borrar" data-id="' +
      e.id +
      '">Borrar</button></div>';
  return h + '</article>';
}
function bloqueAsistencia(t) {
  var as = t.asis || {},
    fams = 0,
    ad = 0,
    ni = 0,
    nov = [],
    L = [];
  Object.keys(as).forEach(function (k) {
    var x = as[k];
    if (x.no) {
      nov.push(famNombre(k));
      return;
    }
    if (x.a || x.n) {
      fams++;
      ad += x.a || 0;
      ni += x.n || 0;
      L.push(esc(famNombre(k) || 'Familia') + ' (' + (x.a || 0) + '+' + (x.n || 0) + ')');
    }
  });
  var h =
    '<div class="asis"><p class="who">' +
    (fams
      ? 'Van ' +
        fams +
        (fams === 1 ? ' familia' : ' familias') +
        ' · ' +
        ad +
        (ad === 1 ? ' adulto' : ' adultos') +
        ' · ' +
        ni +
        (ni === 1 ? ' niño' : ' niños')
      : 'Aún no ha confirmado nadie') +
    '</p>';
  if (L.length) h += '<p class="whof">' + L.join(' · ') + '</p>';
  if (ADMIN) {
    var sin = (S.data.familias || [])
      .filter(function (f) {
        return !as[f.id];
      })
      .map(function (f) {
        return esc(f.nombre);
      });
    if (nov.length) h += '<p class="whof">No van: ' + nov.map(esc).join(', ') + '</p>';
    if (sin.length) h += '<p class="whof">Sin responder: ' + sin.join(', ') + '</p>';
  } else if (S.fam) {
    var m = as[S.fam] || { a: 0, n: 0 };
    h +=
      '<div class="step"><span>Adultos</span><button data-a="as" data-k="a" data-d="-1" data-id="' +
      t.id +
      '" aria-label="Un adulto menos">−</button><b>' +
      (m.no ? 0 : m.a || 0) +
      '</b><button data-a="as" data-k="a" data-d="1" data-id="' +
      t.id +
      '" aria-label="Un adulto más">+</button></div>' +
      '<div class="step"><span>Niños</span><button data-a="as" data-k="n" data-d="-1" data-id="' +
      t.id +
      '" aria-label="Un niño menos">−</button><b>' +
      (m.no ? 0 : m.n || 0) +
      '</b><button data-a="as" data-k="n" data-d="1" data-id="' +
      t.id +
      '" aria-label="Un niño más">+</button></div>' +
      '<div class="acts"><button data-a="as-no" data-id="' +
      t.id +
      '"' +
      (m.no ? ' class="on"' : '') +
      '>' +
      (m.no ? 'Hemos dicho que no vamos' : 'No podremos ir') +
      '</button></div>';
  }
  return h + '</div>';
}
function formTablon() {
  var ed = S.form && S.form.indexOf('aviso:') === 0 ? porId(S.data.tablon, S.form.slice(6)) : null;
  if (S.form !== 'aviso' && !ed)
    return (
      '<button class="btn add" data-a="form" data-v="aviso">' + IC.mas + 'Nuevo aviso</button>'
    );
  var x = ed || { fijado: true },
    c = x.cuando || '';
  return (
    '<form class="card fm" data-f="aviso"><h2>' +
    (ed ? 'Editar aviso' : 'Nuevo aviso') +
    '</h2>' +
    (ed ? '<input type="hidden" name="id" value="' + ed.id + '">' : '') +
    '<label>Tipo<select name="tipo">' +
    [
      ['aviso', 'Aviso'],
      ['encuentro', 'Encuentro'],
    ]
      .concat(x.tipo === 'charla' ? [['charla', 'Charla']] : [])
      .map(function (o) {
        return (
          '<option value="' +
          o[0] +
          '"' +
          ((x.tipo || 'aviso') === o[0] ? ' selected' : '') +
          '>' +
          o[1] +
          '</option>'
        );
      })
      .join('') +
    '</select></label>' +
    '<label>Título<input name="titulo" required maxlength="80" value="' +
    esc(x.titulo || '') +
    '"></label>' +
    '<div class="charopt"><label>Para quién<select name="publico">' +
    [
      ['adultos', 'Adultos'],
      ['jovenes', 'Jóvenes'],
      ['todos', 'Todos'],
    ]
      .map(function (o) {
        return (
          '<option value="' +
          o[0] +
          '"' +
          ((x.publico || 'adultos') === o[0] ? ' selected' : '') +
          '>' +
          o[1] +
          '</option>'
        );
      })
      .join('') +
    '</select></label>' +
    '<label>Adulto que la da<input name="ponente" maxlength="60" value="' +
    esc(x.ponente || '') +
    '" placeholder="Nombre de quien da la charla"></label>' +
    '<p class="hint">Las charlas para jóvenes las lleva siempre un adulto.</p></div>' +
    '<label>Texto<textarea name="texto" rows="3" maxlength="800">' +
    esc(x.texto || '') +
    '</textarea></label>' +
    '<div class="g2"><label>Día (opcional)<input type="date" name="dia" value="' +
    esc(c.slice(0, 10)) +
    '"></label><label>Hora<input type="time" name="hora" value="' +
    esc(c.slice(11, 16) || '21:00') +
    '"></label></div>' +
    '<label>Lugar (opcional)<input name="lugar" maxlength="120" value="' +
    esc(x.lugar || '') +
    '" placeholder="En casa de la Familia …"></label>' +
    '<label class="chk"><input type="checkbox" name="asistencia"' +
    (x.asistencia ? ' checked' : '') +
    '> Pedir que cada familia confirme si va</label>' +
    '<label class="chk"><input type="checkbox" name="contareas"' +
    (x.tareas && x.tareas.length ? ' checked' : '') +
    '> Repartir tareas entre las familias</label>' +
    '<div class="taropt"><label>Tareas<textarea name="tareas" rows="3" maxlength="600" placeholder="Cena&#10;Bebida&#10;Cuidar a los niños&#10;Preparar la oración">' +
    esc(
      (x.tareas || [])
        .map(function (y) {
          return y.t;
        })
        .join('\n'),
    ) +
    '</textarea></label>' +
    '<p class="hint">Una por línea. Cada familia podrá encargarse de una o varias.</p></div>' +
    '<label class="chk"><input type="checkbox" name="fijado"' +
    (x.fijado ? ' checked' : '') +
    '> Fijarlo arriba (importante)</label>' +
    '<p class="hint">Si pones día, saldrá en la Agenda del grupo.</p>' +
    '<div class="acts"><button class="btn" type="submit">' +
    (ed ? 'Guardar' : 'Publicar') +
    '</button><button type="button" data-a="form" data-v="">Cancelar</button></div></form>'
  );
}

function aniversarios(soloTabla) {
  var hoy = new Date(),
    h0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
    L = [];
  (S.data.familias || []).forEach(function (f) {
    if (!f.boda) return;
    var m = /^(\d\d)-(\d\d)$/.exec(f.boda);
    if (!m) return;
    var d = new Date(hoy.getFullYear(), m[1] - 1, +m[2]);
    if (d < h0) d = new Date(hoy.getFullYear() + 1, m[1] - 1, +m[2]);
    L.push({ f: f, d: d, dias: Math.round((d - h0) / 864e5) });
  });
  L.sort(function (a, b) {
    return a.dias - b.dias;
  });
  var hoyL = L.filter(function (x) {
      return x.dias === 0;
    }),
    h = '';
  if (hoyL.length && !soloTabla)
    h +=
      '<article class="card aniv"><span class="pinb">' +
      IC.anillo +
      'Hoy</span><h2>¡Felicidades, ' +
      hoyL
        .map(function (x) {
          return esc(x.f.nombre);
        })
        .join(' y ') +
      '!</h2><p class="tx">Hoy ' +
      (hoyL.length > 1 ? 'celebran' : 'celebra') +
      ' su aniversario de boda. Recemos por ellos.</p></article>';
  h += '<section class="card anivt"><h2 class="anivh">' + IC.anillo + 'Aniversarios de boda</h2>';
  if (!L.length)
    h +=
      '<p class="hint">Aún no hay fechas. ' +
      (ADMIN
        ? 'Cada familia puede añadir la suya en «Mi familia».'
        : 'Añadid la vuestra en <a href="#" data-a="ir" data-v="familia">Mi familia</a>.') +
      '</p>';
  else
    h +=
      '<table><tbody>' +
      L.slice(0, 12)
        .map(function (x) {
          var cuando = x.dias === 0 ? 'Hoy' : x.dias === 1 ? 'Mañana' : 'en ' + x.dias + ' días';
          return (
            '<tr' +
            (x.dias === 0 ? ' class="hoy"' : '') +
            '><td class="fd">' +
            x.d.getDate() +
            ' ' +
            MES[x.d.getMonth()].slice(0, 3) +
            '</td><td class="fn">' +
            esc(x.f.nombre) +
            '</td><td class="fc">' +
            cuando +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table>';
  return h + '</section>';
}

function abrirDet(t, id, foco, dia) {
  S.det = { t: t, id: id, dia, prev: S.det || null, y: window.scrollY };
  S.form = null;
  pinta(0);
  if (foco) {
    var el = document.getElementById('sl-' + foco);
    if (el)
      requestAnimationFrame(function () {
        var bar = document.querySelector('.bar'),
          y =
            el.getBoundingClientRect().top +
            window.scrollY -
            ((bar && bar.offsetHeight) || 60) -
            10;
        window.scrollTo(0, Math.max(0, y));
      });
  }
}
function cerrarDet() {
  var y = S.det ? S.det.y : 0;
  S.det = (S.det && S.det.prev) || null;
  S.form = null;
  pinta(y || 0);
}

/* ---------- acciones ---------- */
function porId(lista, id) {
  return (lista || []).filter(function (x) {
    return x.id === id;
  })[0];
}
var BORR = {};
try {
  BORR = INDIVIDUAL ? {} : JSON.parse(get('borr') || '{}') || {};
} catch (e) {
  BORR = {};
}
function guardaBorr() {
  if (!INDIVIDUAL) set('borr', JSON.stringify(BORR));
  if (S.form === 'charla') navegacion?.programar();
}
function claveBorr(f) {
  if (!f) return null;
  var F = f.dataset.f;
  if (
    /^(entrar|config|claves|ficha|grupo|coche|pedir|colhijos|colecfg|libre|turnoor)$/.test(F)
  )
    return null;
  return F + ':' + ((f.elements.id && f.elements.id.value) || '');
}
function leeForm(f) {
  var o = {};
  Array.prototype.forEach.call(f.elements, function (el) {
    if (!el.name || el.type === 'hidden' || el.type === 'submit' || el.type === 'button') return;
    o[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return o;
}
function teclados() {
  main.querySelectorAll('form[data-f]:not([data-f=entrar])').forEach(function (f) {
    var L = Array.prototype.filter.call(f.elements, function (el) {
      return (
        /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(hidden|checkbox|submit|button)$/.test(el.type)
      );
    });
    L.forEach(function (el, i) {
      if (el.type === 'number') {
        el.setAttribute('inputmode', 'numeric');
        el.setAttribute('pattern', '[0-9]*');
      }
      if (el.type === 'text' || el.tagName === 'TEXTAREA' || !el.getAttribute('type')) {
        el.setAttribute(
          'autocapitalize',
          /^(nombre|n\d+|ponente|adulto)$/.test(el.name) ? 'words' : 'sentences',
        );
        if (!/^(code|token|cf|ca)$/.test(el.name)) el.setAttribute('autocorrect', 'on');
      }
      if (el.tagName === 'INPUT')
        el.setAttribute('enterkeyhint', i < L.length - 1 ? 'next' : 'done');
    });
  });
}
function ponBorradores() {
  main.querySelectorAll('form[data-f]:not([data-f=entrar])').forEach(function (f) {
    var k = claveBorr(f),
      o = k && BORR[k];
    if (!o) return;
    Object.keys(o).forEach(function (n) {
      var el = f.elements[n];
      if (!el || (el.length && !el.tagName)) return;
      if (el.type === 'checkbox') el.checked = !!o[n];
      else {
        el.value = o[n];
        // Sin propagar el evento, restaurar una lista no sobrescribe el resto del borrador.
        if (el instanceof HTMLSelectElement) el.dispatchEvent(new Event('change'));
      }
    });
  });
}
document.addEventListener('input', function (e) {
  var f = e.target.closest && e.target.closest('form[data-f]'),
    k = claveBorr(f);
  if (!k) return;
  BORR[k] = leeForm(f);
  guardaBorr();
});
document.addEventListener('change', function (e) {
  var f = e.target.closest && e.target.closest('form[data-f]'),
    k = claveBorr(f);
  if (f?.dataset.f === 'charla' && e.target.name === 'modo') {
    // Una fecha inválida que queda oculta al cambiar de grupo no debe bloquear el envío.
    for (const bloque of f.querySelectorAll('fieldset.sx'))
      bloque.disabled = getComputedStyle(bloque).display === 'none';
  }
  if (!k) return;
  BORR[k] = leeForm(f);
  guardaBorr();
});
var FORMV = {};
const posiciones = new Map();
function ir(v) {
  if (!TABS.some((t) => t[0] === v)) return;
  const otra = v !== S.vista;
  if (otra) {
    posiciones.set(S.vista, S.det?.y ?? window.scrollY);
    PREV[v] = VISTO[v] || 0;
  }
  S.det = null;
  FORMV[S.vista] = S.form;
  S.vista = v;
  S.form = FORMV[v] || null;
  S.volverY = null;
  pinta(otra && !S.form ? posiciones.get(v) || 0 : 0);
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]');
  if (!a) return;
  e.preventDefault();
  if (restaurando) return;
  const { a: action, v } = a.dataset;
  if (action === 'ir' && v === S.vista && !S.det && !S.form && a.closest('nav.tabs')) {
    window.scrollTo(0, 0);
    return;
  }
  if (action === 'form') return cambiar(v ? 'forward' : 'back', () => actuar(a));
  if (['det', 'mifam', 'nueva-familia', 'ir-ficha', 'colhijos-ir'].includes(action))
    return cambiar('forward', () => actuar(a));
  if (['det-cerrar', 'form-cerrar', 'ficha-cancelar', 'cambiar-fam'].includes(action))
    return cambiar('back', () => actuar(a));
  if (['ir', 'abrir-cole', 'ircole', 'plseg', 'oraseg'].includes(action))
    return cambiar('tab', () => actuar(a));
  actuar(a);
});
async function salirDelDispositivo() {
  if (!S.token || restaurando) return;
  if (pendientes) return alerta('Espera a que se guarden los cambios.');
  revision++;
  const salida = INDIVIDUAL ? cerrarAcceso() : Promise.resolve();
  S.token = null;
  S.data = null;
  S.fam = null;
  ['fam', 'cache', 'borr', 'vista', 'visto'].forEach(del);
  if (DEMO) {
    try {
      localStorage.removeItem(DM.k);
    } catch {}
  }
  if (INDIVIDUAL) document.getElementById('root')?.replaceChildren();
  try {
    await Promise.all([borrarSesion(), Promise.race([salida, new Promise((r) => setTimeout(r, 2000))])]);
    location.replace(location.pathname);
    return true;
  } catch {
    alerta('No se pudo borrar la sesión. Inténtalo otra vez.');
  }
}

function actuar(a) {
  var A = a.dataset.a,
    id = a.dataset.id;

  if (!a.matches('input,textarea,select')) window.getSelection()?.removeAllRanges();
  if (A === 'actualizar') {
    if (S.cargando) return;
    S.etag = null;
    return cargar(true);
  }
  if (A === 'nueva-familia' && ADMIN) {
    FORMV.familias = null;
    posiciones.delete('familias');
    ir('familias');
    main.querySelector('form[data-f=familia] input')?.focus();
    return;
  }
  if (A === 'abrir-cole') {
    S.plSeg = 'c';
    set('plseg', 'c');
    S.colOff = null;
    FORMV.planes = null;
    posiciones.delete('planes');
    return ir('planes');
  }
  if (A === 'ir') return ir(a.dataset.v);
  if (A === 'todos-av') {
    S.todosAv = true;
    pinta();
    return;
  }
  if (A === 'todas-enc') {
    S.todasEnc = true;
    pinta();
    return;
  }
  if (A === 'det') return abrirDet(a.dataset.t, a.dataset.id || '', a.dataset.f, a.dataset.d);
  if (A === 'det-cerrar') return cerrarDet();
  if (A === 'plseg') {
    S.plSeg = a.dataset.v;
    set('plseg', a.dataset.v);
    S.form = null;
    pinta();
    return;
  }
  if (A === 'coledia') {
    diaElegido(a.dataset.d);
    pinta();
    return;
  }
  if (A === 'viaje') return cambiarViaje(a);
  if (A === 'csem') {
    S.colOff = (S.colOff || 0) + +a.dataset.d;
    pinta();
    return;
  }
  if (A === 'oraseg') {
    S.oraSeg = a.dataset.v;
    set('oraseg', a.dataset.v);
    S.form = null;
    pinta();
    return;
  }
  if (A === 'ch-asis') {
    const { k, d: dia, v } = a.dataset;
    const valor = a.getAttribute('aria-pressed') === 'true' ? '' : v;
    return cambia((d) => responderCharla(porId(d.charlas, id), S.fam, k, dia, valor));
  }
  if (A === 'ch-casa')
    return cambia(function (d) {
      var c = porId(d.charlas, id),
        x = c?.ses.find((s) => s.g === a.dataset.k && diaSesion(c, s) === a.dataset.d);
      if (a.dataset.d < hoyStr()) return false;
      if (!x || !S.fam) return false;
      if (x.casa || x.lugar) {
        alerta('Otra familia ya se ha ofrecido.');
        return false;
      }
      x.casa = S.fam;
      c.mod = Date.now();
    }).then(function (ok) {
      if (ok) alerta('Gracias: la charla será en vuestra casa.');
    });
  if (A === 'ch-casa-no')
    return conDeshacer('Ya no acogéis la charla', function (d) {
      var c = porId(d.charlas, id),
        x = c?.ses.find((s) => s.g === a.dataset.k && diaSesion(c, s) === a.dataset.d);
      if (a.dataset.d < hoyStr()) return false;
      if (!x || x.casa !== S.fam) return false;
      x.casa = '';
    });
  if (A === 'ch-borrar') {
    if (S.det && S.det.t === 'charla') S.det = null;
    return conDeshacer('Charla borrada', function (d) {
      d.charlas = (d.charlas || []).filter(function (c) {
        return !(c.id === id && (ADMIN || c.familia === S.fam));
      });
    });
  }
  if (A === 'tor')
    return cambia(function (d) {
      var t = porId(d.turnosOr, id),
        k = a.dataset.k;
      if (!t || !S.fam) return false;
      t.huecos = t.huecos || {};
      var L = t.huecos[k] || [];
      if (L.indexOf(S.fam) >= 0)
        L = L.filter(function (f) {
          return f !== S.fam;
        });
      else L.push(S.fam);
      if (L.length) t.huecos[k] = L;
      else delete t.huecos[k];
    });
  if (A === 'tor-borrar')
    return conDeshacer('Turno borrado', function (d) {
      d.turnosOr = (d.turnosOr || []).filter(function (t) {
        return !(t.id === id && (ADMIN || t.familia === S.fam));
      });
    });
  if (A === 'csem0') {
    S.colOff = 0;
    S.colDia = null;
    pinta();
    return;
  }
  if (A === 'cviaje' || A === 'ircole') {
    S.plSeg = 'c';
    set('plseg', 'c');
    if (a.dataset.d) diaElegido(a.dataset.d);
    else S.colOff = null;
    FORMV.planes = null;
    return ir('planes');
  }
  if (A === 'cdiaop') {
    var lk0 = a.dataset.d,
      sl0 = libreSuelto(lk0),
      lb0 = libreDe(lk0);
    if (lk0 < hoyStr()) return;
    if (lb0 && !sl0) return alerta(lb0 + ': lo gestiona quien organiza el grupo.');
    hojaElegir(
      cap(diaSem(lk0)) + ' ' + diaDe(lk0).getDate(),
      lb0 ? 'Marcado como día sin colegio.' : '',
      [
        lb0
          ? {
              t: 'Sí hay colegio este día',
              c: 'pri',
              fn: function () {
                cambia(function (d) {
                  if (!d.cole) return false;
                  d.cole.lib = (d.cole.lib || []).filter(function (l) {
                    return !(l.d === lk0 && (l.h || l.d) === lk0);
                  });
                  marcaU(d);
                });
              },
            }
          : {
              t: 'No hay colegio este día',
              fn: function () {
                conDeshacer('Marcado: no hay colegio', function (d) {
                  if (!d.cole) return false;
                  d.cole.lib = d.cole.lib || [];
                  d.cole.lib.push({
                    d: lk0,
                    h: lk0,
                    t: 'Sin colegio',
                    fam: S.fam || null,
                  });
                  marcaU(d);
                });
              },
            },
      ],
    );
    return;
  }
  if (A === 'clibre') {
    var lk = a.dataset.d;
    return conDeshacer('Marcado: no hay colegio', function (d) {
      if (!d.cole) return false;
      d.cole.lib = d.cole.lib || [];
      d.cole.lib.push({ d: lk, h: lk, t: 'Sin colegio', fam: S.fam || null });
      marcaU(d);
    });
  }
  if (A === 'chay') {
    var hk = a.dataset.d;
    return cambia(function (d) {
      if (!d.cole) return false;
      d.cole.lib = (d.cole.lib || []).filter(function (l) {
        return !(l.d === hk && (l.h || l.d) === hk);
      });
      marcaU(d);
    });
  }
  if (A === 'lib-quitar') {
    var lq = a.dataset.v.split('|');
    return conDeshacer('Quitado', function (d) {
      if (!d.cole) return false;
      d.cole.lib = (d.cole.lib || []).filter(function (l) {
        return !(l.d === lq[0] && (l.h || l.d) === lq[1]);
      });
    });
  }
  if (A === 'ir-ficha') {
    S.form = null;
    S.det = null;
    FORMV.familia = 'ficha';
    ir('familia');
    return;
  }
  if (A === 'colhijos-ir') {
    S.det = null;
    S.form = null;
    S.plSeg = 'c';
    FORMV.planes = 'colhijos';
    if (S.vista === 'planes') {
      S.form = 'colhijos';
      pinta();
      window.scrollTo(0, 0);
    } else ir('planes');
    return;
  }
  if (A === 'push-on') return activarAvisos();
  if (A === 'push-off') return desactivarAvisos();
  if (A === 'avb-no') {
    set('avbanner', 'no');
    pinta();
    return;
  }
  if (A === 'modo') {
    S.modoPlanes = a.dataset.v;
    pinta();
    return;
  }
  if (A === 'mes') {
    var b0 = S.mes ? parseLocal(S.mes + '-01T00:00') : new Date();
    var nb = new Date(b0.getFullYear(), b0.getMonth() + +a.dataset.d, 1);
    S.mes = nb.getFullYear() + '-' + p2(nb.getMonth() + 1);
    S.diaSel = hoyStr().startsWith(S.mes) ? hoyStr() : S.mes + '-01';
    pinta();
    return;
  }
  if (A === 'dia') {
    S.diaSel = a.dataset.v;
    S.mes = a.dataset.v.slice(0, 7);
    if (a.classList.contains('ag') && S.det?.t !== 'agenda') return abrirDet('agenda', '');
    pinta();
    if (a.classList.contains('ag')) window.scrollTo(0, 0);
    return;
  }
  if (A === 'share') {
    var tx = '';
    if (a.dataset.t === 'plan') {
      var pl = porId(S.data.planes, id);
      if (pl)
        tx =
          'Plan para los chicos: ' +
          pl.titulo +
          '\n' +
          fmtDT(pl.inicio) +
          (pl.fin ? ' a ' + pl.fin : '') +
          ' · ' +
          pl.donde;
    } else if (a.dataset.t === 'aviso') {
      var av = porId(S.data.tablon, id);
      if (av)
        tx =
          av.titulo +
          (av.cuando ? '\n' + fmtDT(av.cuando) : '') +
          (av.lugar ? ' · ' + av.lugar : '') +
          (av.texto ? '\n' + av.texto : '');
    } else if (a.dataset.t === 'charla') {
      var ch = porId(S.data.charlas, id);
      if (ch) tx = textoCharla(charlasPorDia(ch).find((c) => c.dia === a.dataset.d) || ch);
    } else if (a.dataset.t === 'tor') {
      var to = porId(S.data.turnosOr, id);
      if (to)
        tx =
          to.titulo +
          (to.lugar ? ' · ' + to.lugar : '') +
          (to.intencion ? '\nPor ' + to.intencion.replace(/^por\s+/i, '') : '') +
          '\nApúntate a un turno en la app del grupo.';
    } else {
      var it = porId(S.data.intenciones, id);
      if (it)
        tx =
          'Os pedimos oración: ' +
          it.texto +
          (it.cadena ? '\n(Cadena de oración: apúntate a un día en la app)' : '');
    }
    if (tx) compartirTexto(tx);
    return;
  }
  if (A === 'as')
    return cambia(function (d) {
      var t = porId(d.tablon, id);
      if (!t || !S.fam) return false;
      t.asis = t.asis || {};
      var m = t.asis[S.fam] || { a: 0, n: 0 };
      if (m.no) m = { a: 0, n: 0 };
      var k = a.dataset.k;
      m[k] = Math.max(0, Math.min(20, (m[k] || 0) + +a.dataset.d));
      if (m.a || m.n) t.asis[S.fam] = { a: m.a || 0, n: m.n || 0 };
      else delete t.asis[S.fam];
    });
  if (A === 'tarea')
    return cambia(function (d) {
      var t = porId(d.tablon, id),
        x = t && t.tareas && t.tareas[+a.dataset.i];
      if (!x || !S.fam) return false;
      if (x.f === S.fam) x.f = null;
      else if (!x.f) x.f = S.fam;
      else {
        alerta('Otra familia ya se ha encargado.');
        return false;
      }
    });
  if (A === 'tarea-libre') {
    return conDeshacer('Tarea liberada', function (d) {
      var t = porId(d.tablon, id),
        x = t && t.tareas && t.tareas[+a.dataset.i];
      if (!x) return false;
      x.f = null;
    });
  }
  if (A === 'votar')
    return cambia(function (d) {
      var e = porId(d.encuestas, id),
        i = +a.dataset.i;
      if (!e || e.cerrada || !S.fam) return false;
      e.votos = e.votos || {};
      if (e.votos[S.fam] === i) delete e.votos[S.fam];
      else e.votos[S.fam] = i;
    });
  if (A === 'enc-cerrar')
    return cambia(function (d) {
      var e = porId(d.encuestas, id);
      if (!e) return false;
      if (!ADMIN && e.familia !== S.fam) return false;
      e.cerrada = !e.cerrada;
      e.mod = Date.now();
    });
  if (A === 'enc-borrar') {
    return conDeshacer('Encuesta borrada', function (d) {
      var e = porId(d.encuestas, id);
      if (!e || (!ADMIN && e.familia !== S.fam)) return false;
      d.encuestas = d.encuestas.filter(function (x) {
        return x.id !== id;
      });
    });
  }
  if (A === 'as-no')
    return cambia(function (d) {
      var t = porId(d.tablon, id);
      if (!t || !S.fam) return false;
      t.asis = t.asis || {};
      if (t.asis[S.fam] && t.asis[S.fam].no) delete t.asis[S.fam];
      else t.asis[S.fam] = { no: true };
    });
  if (A === 'turno') {
    var key = a.dataset.k;
    return cambia(function (d) {
      var x = porId(d.intenciones, id);
      if (!x || !x.cadena || !S.fam) return false;
      x.cadena.turnos = x.cadena.turnos || {};
      var F = x.cadena.turnos[key] || [],
        k = F.indexOf(S.fam);
      if (k >= 0) F.splice(k, 1);
      else F.push(S.fam);
      if (F.length) x.cadena.turnos[key] = F;
      else delete x.cadena.turnos[key];
    });
  }
  if (A === 'coche')
    return cambia(function (d) {
      var p = porId(d.planes, id);
      if (!p || !S.fam) return false;
      p.coches = p.coches || {};
      var n = Math.max(0, Math.min(8, (p.coches[S.fam] || 0) + +a.dataset.d));
      if (n) p.coches[S.fam] = n;
      else delete p.coches[S.fam];
    });
  if (A === 'ficha-cancelar') {
    S.fichaEd = null;
    S.fichaSucia = false;
    S.form = null;
    pinta();
    window.scrollTo(0, S.volverY ?? 0);
    S.volverY = null;
    return;
  }
  if (A === 'boda-quitar')
    return cambia(function (d) {
      var x = porId(d.familias, S.fam);
      if (!x) return false;
      delete x.boda;
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
      }
    });
  if (A === 'miem-mas' || A === 'miem-quitar') {
    var fm = document.querySelector('form[data-f=ficha]');
    S.fichaEd = leeFicha(fm);
    S.fichaSucia = true;
    if (A === 'miem-mas') S.fichaEd.push({ n: '', r: a.dataset.v, f: '' });
    else S.fichaEd.splice(+a.dataset.i, 1);
    S.fichaNoLeer = true;
    pinta();
    return;
  }
  if (A === 'form-cerrar') {
    var cb = document.querySelector(
      'main form[data-f] [data-a=form][data-v=""], main form[data-f] [data-a=ficha-cancelar]',
    );
    if (cb) {
      cb.click();
      return;
    }
    S.form = null;
    pinta();
    if (S.volverY != null) {
      window.scrollTo(0, S.volverY);
      S.volverY = null;
    }
    return;
  }
  if (A === 'form') {
    var nv = a.dataset.v || null;
    if (!nv) {
      var fo =
          main.querySelector('form[data-f]:not([data-f=ficha]):not([data-f=boda])') ||
          main.querySelector('form[data-f]'),
        kk = claveBorr(fo);
      if (kk) {
        delete BORR[kk];
        guardaBorr();
      }
    }
    if (nv && S.volverY == null) S.volverY = window.scrollY;
    S.form = nv;
    pinta();
    if (nv) {
      var nm = { fam: 'famed' }[nv.split(':')[0]] || nv.split(':')[0],
        fx = main.querySelector('form[data-f="' + nm + '"]');
      if (fx) {
        window.scrollTo(0, 0);
      }
    } else if (S.volverY != null) {
      window.scrollTo(0, S.volverY);
      S.volverY = null;
    }
    return;
  }

  if (A === 'salir') {
    if (pendientes) return alerta('Espera a que se guarden los cambios.');
    return confirmarSalida(a, DEMO, salirDelDispositivo);
  }
  if (INDIVIDUAL && (A === 'mifam' || A === 'cambiar-fam')) return;
  if (A === 'mifam') {
    S.fam = id;
    set('fam', id);
    if (!location.hash) S.vista = 'tablon';
    pinta();
    window.scrollTo(0, 0);
    return;
  }
  if (A === 'cambiar-fam') {
    del('vista');
    S.fam = null;
    del('fam');
    pinta();
    window.scrollTo(0, 0);
    return;
  }
  if (A === 'fijar')
    return cambia(function (d) {
      var x = porId(d.tablon, id);
      if (!x) return false;
      x.fijado = !x.fijado;
    });
  if (A === 'borrar-aviso') {
    return conDeshacer('Aviso borrado', function (d) {
      d.tablon = d.tablon.filter(function (x) {
        return x.id !== id;
      });
    });
  }
  if (A === 'rezo')
    return cambia(function (d) {
      var x = porId(d.intenciones, id);
      if (!x) return false;
      if (!S.fam) return false;
      x.rezan = (x.rezan || []).filter(function (r) {
        return famNombre(r) || r === S.fam;
      });
      var k = x.rezan.indexOf(S.fam);
      if (k >= 0) x.rezan.splice(k, 1);
      else x.rezan.push(S.fam);
    });
  if (A === 'cumplida')
    return cambia(function (d) {
      var x = porId(d.intenciones, id);
      if (!x) return false;
      x.cumplida = !x.cumplida;
    });
  if (A === 'borrar-int') {
    return conDeshacer('Intención borrada', function (d) {
      d.intenciones = d.intenciones.filter(function (x) {
        return x.id !== id;
      });
    });
  }
  if (A === 'mas' || A === 'menos') {
    var pq = porId(S.data.planes, id);
    if (A === 'mas' && pq && pq.plazas && totalPlan(pq) >= pq.plazas) {
      alerta('Ya está completo.');
      return;
    }
  }
  if (A === 'mas' || A === 'menos')
    return cambia(function (d) {
      var p = porId(d.planes, id);
      if (!p) return false;
      p.apuntados = p.apuntados || {};
      if (A === 'mas' && p.plazas && totalPlan(p) >= p.plazas) return false;
      var n = (p.apuntados[S.fam] || 0) + (A === 'mas' ? 1 : -1);
      n = Math.max(0, Math.min(8, n));
      if (n) p.apuntados[S.fam] = n;
      else delete p.apuntados[S.fam];
      if (n && p.nov) delete p.nov[S.fam];
    });
  if (A === 'noir') {
    return conDeshacer('Habéis dicho que no podéis ir', function (d) {
      var p = porId(d.planes, id);
      if (!p || !S.fam) return false;
      p.apuntados = p.apuntados || {};
      delete p.apuntados[S.fam];
      p.nov = p.nov || {};
      p.nov[S.fam] = true;
    });
  }
  if (A === 'plan-si')
    return cambia(function (d) {
      var p = porId(d.planes, id);
      if (!p || !p.nov) return false;
      delete p.nov[S.fam];
    });
  if (A === 'borrar-plan') {
    var pp = porId(S.data.planes, id);
    if (!ADMIN && (!pp || pp.familia !== S.fam)) return;
    return conDeshacer('Plan borrado', function (d) {
      d.planes = d.planes.filter(function (x) {
        return x.id !== id;
      });
    });
  }
  if (A === 'quitar-fam') {
    return conDeshacer('Familia quitada del grupo', function (d) {
      d.familias = d.familias.filter(function (x) {
        return x.id !== id;
      });
      if (d.fichas) delete d.fichas[id];
      if (d.cumplesA) delete d.cumplesA[id];
      d.planes = d.planes.filter(function (p) {
        if (p.apuntados) delete p.apuntados[id];
        if (p.nov) delete p.nov[id];
        return p.familia !== id;
      });
    });
  }
  if (A === 'compartir') {
    compartirEnlace();
    return;
  }
  if (A === 'qr') {
    hojaQR();
    return;
  }
}
document.addEventListener('input', function (e) {
  if (e.target.closest && e.target.closest('form[data-f=ficha]')) S.fichaSucia = true;
});
(function () {
  var sx = 0,
    sy = 0,
    on = false;
  document.addEventListener(
    'touchstart',
    function (e) {
      on = !!(
        S.det &&
        S.det.t === 'cdia' &&
        e.touches.length === 1 &&
        !document.querySelector('.hoja')
      );
      if (!on) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchend',
    function (e) {
      if (!on || !S.det || S.det.t !== 'cdia') return;
      on = false;
      var t = e.changedTouches[0],
        dx = t.clientX - sx,
        dy = t.clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      var d = diaDe(S.det.id),
        paso = dx < 0 ? 1 : -1,
        n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + paso);
      while (n.getDay() === 0 || n.getDay() === 6) n.setDate(n.getDate() + paso);
      S.det.id = ymd(n);
      pinta();
      var m = document.querySelector('main');
      if (m) {
        m.classList.remove('desl', 'desr');
        void m.offsetWidth;
        m.classList.add(paso > 0 ? 'desl' : 'desr');
      }
    },
    { passive: true },
  );
})();
document.addEventListener('submit', function (e) {
  var f = e.target.closest('form[data-f]');
  if (!f || f.dataset.f === 'entrar') return;
  e.preventDefault();
  if (restaurando) return;
  var k = claveBorr(f),
    r = enviar(e, f);
  Promise.resolve(r).then(function (ok) {
    var fv = main.querySelector('form[data-f="' + f.dataset.f + '"]');
    if (k && (ok === true || !fv)) {
      delete BORR[k];
      guardaBorr();
      if (ok === true && fv && f.dataset.f !== 'ficha' && f.dataset.f !== 'grupo') fv.reset();
    }
    if (!S.form && S.volverY != null) {
      window.scrollTo(0, S.volverY);
      S.volverY = null;
    }
  });
});
function enviar(e, f) {
  var F = f.dataset.f,
    v = function (n) {
      var el = f.elements[n];
      return el ? (el.type === 'checkbox' ? el.checked : String(el.value).trim()) : '';
    };

  if (F === 'libre' && periodo) {
    return periodo.guardar(f, ({ d: desde, h: hasta, t: motivo }) => {
      const [ld, lh] = [desde, hasta || desde].sort();
      const lt = motivo.trim().slice(0, 40) || 'Sin colegio';
      return cambia(function (d) {
        if (!d.cole?.on) return false;
        d.cole.lib ??= [];
        d.cole.lib.push({ d: ld, h: lh, t: lt });
        marcaU(d);
      }, null, true);
    }).then(function (ok) {
      if (ok) alerta('Periodo añadido.');
      return ok;
    });
  }
  var btn = f.querySelector('[type=submit]');
  if (btn) {
    btn.disabled = true;
    setTimeout(function () {
      btn.disabled = false;
    }, 3000);
  }
  if (F === 'aviso') {
    var ida = v('id') || nid(),
      esEd = !!v('id'),
      cu = v('dia') ? v('dia') + 'T' + (v('hora') || '21:00') : '',
      ahora = Date.now();
    var tp = v('tipo') || 'aviso';
    if (tp === 'charla' && v('publico') === 'jovenes' && !v('ponente').trim()) {
      alerta('Una charla para jóvenes la tiene que llevar un adulto: escribe quién la da.');
      return;
    }
    var campos = {
      tipo: tp,
      publico: tp === 'charla' ? v('publico') : null,
      ponente: tp === 'charla' ? v('ponente').trim().slice(0, 60) : null,
      titulo: v('titulo'),
      texto: v('texto'),
      fijado: v('fijado'),
      cuando: cu,
      lugar: v('lugar'),
      asistencia: v('asistencia'),
    };
    var tl = (v('contareas') ? v('tareas') : '')
      .split('\n')
      .map(function (y) {
        return y.trim();
      })
      .filter(Boolean)
      .slice(0, 15);
    return cambia(function (d) {
      var ant = {};
      if (esEd) {
        var x0 = porId(d.tablon, ida);
        ((x0 && x0.tareas) || []).forEach(function (y) {
          if (y.f && !ant[y.t]) ant[y.t] = y.f;
        });
      }
      campos.tareas = tl.map(function (y) {
        return ant[y] ? { t: y, f: ant[y] } : { t: y, f: null };
      });
      if (esEd) {
        var x = porId(d.tablon, ida);
        if (!x) return false;
        Object.keys(campos).forEach(function (k) {
          x[k] = campos[k];
        });
        x.mod = ahora;
      } else {
        campos.id = ida;
        campos.fecha = ahora;
        campos.asis = {};
        d.tablon.push(campos);
      }
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
      }
    });
  }
  if (F === 'encuesta') {
    var ops = v('ops')
      .split('\n')
      .map(function (y) {
        return y.trim();
      })
      .filter(Boolean)
      .slice(0, 8);
    if (ops.length < 2) {
      alerta('Escribe al menos dos opciones, una por línea.');
      return;
    }
    var ide = nid(),
      fe = Date.now(),
      pq = v('preg');
    return cambia(function (d) {
      d.encuestas = d.encuestas || [];
      d.encuestas.push({
        id: ide,
        preg: pq,
        ops: ops,
        votos: {},
        familia: ADMIN ? null : S.fam,
        autor: DEV,
        fecha: fe,
        cerrada: false,
      });
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
      }
    });
  }
  if (F === 'intencion') {
    var idi = nid(),
      fi = Date.now(),
      cad = v('cadena')
        ? {
            desde: v('desde') || hoyStr(),
            dias: Math.max(1, Math.min(30, +v('dias') || 7)),
            turnos: {},
          }
        : null;
    return cambia(function (d) {
      var o = {
        id: idi,
        texto: v('texto'),
        familia: v('anon') ? null : S.fam,
        autor: DEV,
        fecha: fi,
        rezan: [],
        cumplida: false,
      };
      if (cad) o.cadena = JSON.parse(JSON.stringify(cad));
      d.intenciones.push(o);
    }).then(function (ok) {
      if (ok) alerta('Gracias. Las familias rezarán por ello.');
      return ok;
    });
  }
  if (F === 'plan') {
    var emin = +v('emin'),
      emax = +v('emax');
    if (emax < emin) {
      var x = emin;
      emin = emax;
      emax = x;
    }
    var n = Math.max(0, Math.min(8, parseInt(v('n'), 10) || 0)),
      ap = {};
    if (n && S.fam) ap[S.fam] = n;
    var idp = v('id') || nid(),
      esE = !!v('id'),
      fp = Date.now(),
      pz = Math.max(0, Math.min(60, parseInt(v('plazas'), 10) || 0));
    var cp = {
      titulo: v('titulo'),
      que: v('que'),
      donde: v('donde'),
      inicio: v('dia') + 'T' + v('hora'),
      fin: v('fin'),
      adulto: v('adulto'),
      llevar: v('llevar'),
      edadMin: emin,
      edadMax: emax,
      plazas: pz || null,
    };
    return cambia(function (d) {
      if (esE) {
        var x = porId(d.planes, idp);
        if (!x || (!ADMIN && x.familia !== S.fam)) return false;
        Object.keys(cp).forEach(function (k) {
          x[k] = cp[k];
        });
        x.mod = fp;
      } else {
        var o = JSON.parse(JSON.stringify(cp));
        o.id = idp;
        o.familia = S.fam;
        o.autor = DEV;
        o.apuntados = JSON.parse(JSON.stringify(ap));
        o.coches = {};
        o.fecha = fp;
        d.planes.push(o);
      }
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
        alerta(esE ? 'Plan actualizado.' : 'Plan publicado.');
      }
    });
  }
  if (F === 'ficha') {
    var M = leeFicha(f).filter(function (x) {
      return x.n;
    });
    if (M.some((x) => x.compartirCumple && (!x.f || x.f > hoyStr()))) {
      btn.disabled = false;
      alerta('Indica la fecha de cada cumpleaños que quieras compartir o elige «Privado».');
      return false;
    }
    S.fichaEd = null;
    S.fichaSucia = false;
    return guardaFicha(M, 'Ficha guardada.');
  }
  if (F === 'coche') return guardarCoche(f);
  if (F === 'colhijos') {
    var M2 = miembros(S.fam).map(function (x) {
      return JSON.parse(JSON.stringify(x));
    });
    M2.forEach(function (x, i) {
      var el = f.elements['c' + i];
      if (el) x.c = el.value;
    });
    return guardaFicha(M2, 'Guardado. Ya salen en el cuadrante.');
  }
  if (F === 'charla') {
    var cc = leeCharla(f),
      cid = v('id'),
      cn = nid(),
      cf = Date.now();
    const error = errorCharla(cc);
    if (error) {
      if (btn) btn.disabled = false;
      f.elements[error[0]].focus();
      alerta(error[1]);
      return;
    }
    return cambia(function (d) {
      d.charlas = d.charlas || [];
      if (cid) {
        return editarCharla(porId(d.charlas, cid), cc);
      } else
        d.charlas.push({
          id: cn,
          titulo: cc.titulo,
          dia: cc.dia,
          modo: cc.modo,
          ses: cc.ses,
          asis: {},
          familia: ADMIN ? null : S.fam,
          autor: DEV,
          fecha: cf,
        });
    }, 'Charla').then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
        alerta(cid ? 'Charla guardada.' : 'Charla publicada.');
      }
      return ok;
    });
  }
  if (F === 'turnoor') {
    var tp = (f.querySelector('input[name=tipo]:checked') || {}).value || 'horas',
      tn = nid(),
      tfe = Date.now(),
      o = {
        id: tn,
        titulo: v('titulo').slice(0, 80),
        lugar: v('lugar').slice(0, 100),
        intencion: v('intencion').slice(0, 120),
        tipo: tp,
        huecos: {},
        familia: ADMIN ? null : S.fam,
        autor: DEV,
        fecha: tfe,
      };
    if (!o.titulo) {
      alerta('Escribe qué es (adoración, Rosario…).');
      return;
    }
    if (tp === 'horas') {
      o.dia = v('dia');
      o.desde = v('desde') || '20:00';
      o.hasta = v('hasta') || '21:00';
      o.tramo = +v('tramo') || 60;
      o.rep = !!v('rep');
      if (!o.dia) {
        alerta('Pon el día.');
        return;
      }
      if (hmMin(o.hasta) === hmMin(o.desde)) {
        alerta('La hora de fin tiene que ser distinta de la de inicio.');
        return;
      }
    } else {
      o.d0 = v('d0');
      o.n = Math.max(1, Math.min(30, +v('n') || 7));
      if (!o.d0) {
        alerta('Pon desde qué día.');
        return;
      }
    }
    return cambia(function (d) {
      d.turnosOr = d.turnosOr || [];
      d.turnosOr.push(JSON.parse(JSON.stringify(o)));
    }, 'Turno').then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
        alerta('Publicado. Ya se pueden apuntar las familias.');
      }
      return ok;
    });
  }
  if (F === 'colecfg') {
    var nm = [v('c0'), v('c1'), v('c2')],
      ids = ['a', 'o', 't'],
      CL = [];
    nm.forEach(function (n, i) {
      if (n) CL.push({ id: ids[i], n: n.slice(0, 40) });
    });
    if (v('on') && !CL.length) {
      alerta('Escribe el nombre de al menos un colegio.');
      return;
    }
    var HH = {};
    [1, 2, 3, 4, 5].forEach(function (dd) {
      HH[dd] = [v('l' + dd) || '08:45', v('r' + dd) || '17:00'];
    });
    return cambia(function (d) {
      d.cole = d.cole || {};
      d.cole.on = !!v('on');
      d.cole.coles = CL;
      d.cole.h = HH;
    }).then(function (ok) {
      if (ok) alerta(v('on') ? 'Cuadrante del colegio guardado.' : 'Cuadrante desactivado.');
      return ok;
    });
  }
  if (F === 'famed') {
    var idf2 = v('id'),
      nb = v('nombre').trim().slice(0, 40),
      bdx = v('m') && v('d') ? v('m') + '-' + v('d') : '';
    if (!nb) return;
    return cambia(function (d) {
      var x = porId(d.familias, idf2);
      if (!x) return false;
      x.nombre = nb;
      if (bdx) x.boda = bdx;
      else delete x.boda;
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
      }
    });
  }
  if (F === 'boda') {
    var bd = v('m') && v('d') ? v('m') + '-' + v('d') : '';
    return cambia(function (d) {
      var x = porId(d.familias, S.fam);
      if (!x) return false;
      if (bd) x.boda = bd;
      else delete x.boda;
    }).then(function (ok) {
      if (ok) {
        S.form = null;
        pinta();
        alerta(bd ? 'Guardado. ¡Felicidades por adelantado!' : 'Aniversario quitado.');
      }
    });
  }
  if (F === 'familia') {
    var idf = 'f' + nid();
    return cambia(function (d) {
      d.familias.push({ id: idf, nombre: v('nombre').slice(0, 40) });
    });
  }
  if (F === 'grupo')
    return cambia(function (d) {
      d.grupo = v('grupo').slice(0, 80);
    }).then(function (ok) {
      if (ok) alerta('Guardado.');
    });
  if (F === 'claves' && ADMIN && !INDIVIDUAL) return cambiarClaves(v('cf'), v('ca'), v('token'));
}

export async function entrar(code) {
  if (INDIVIDUAL ? !code.trim() : !normCode(code)) return 'Introduce tu contraseña.';
  try {
    if (INDIVIDUAL) {
      const r = await autenticar(code);
      recuperandoSesion = false;
      S.fam = r.familia;
      S.token = r.sesion;
      S.error = '';
      S.etag = null;
      S.sha = null;
      S.aviso = '';
      if (soloBiblioteca) guardarDatos();
      pinta();
      await cargar(true);
      return '';
    }
    const r = await ST.leer('acceso.json');
    if (r.no) return 'El acceso al grupo no está disponible.';
    const acc = JSON.parse(r.txt);
    let tok;
    try {
      tok = await descifra(ADMIN ? acc.admin : acc.familias, code);
    } catch {
      return ADMIN ? 'Revisa la clave de administración.' : 'Revisa la clave del grupo.';
    }
    if (!tok) return 'Acceso no disponible.';
    S.token = tok;
    S.error = '';
    S.etag = null;
    S.sha = null;
    S.aviso = '';
    pinta();
    await cargar(true);
    return '';
  } catch (e) {
    return mensajeAcceso(e);
  }
}
function cambiarClaves(cf, ca, token) {
  if (normCode(cf).length < 6 || normCode(ca).length < 6 || normCode(cf) === normCode(ca)) {
    alerta('Escribe dos claves distintas de al menos 6 letras o números.');
    return;
  }
  var tok = (token || '').trim() || S.token;
  return ST.probar(tok)
    .then(function (ok) {
      if (!ok) {
        alerta('Ese permiso del servidor no sirve para guardar.');
        return;
      }
      var nuevo = tok !== S.token,
        ids = Object.keys((S.data && S.data.fichas) || {});
      var recif = nuevo
        ? Promise.all(
            ids.map(function (id) {
              return descifraFicha(S.data.fichas[id], S.token)
                .then(function (o) {
                  return cifraFicha(o, tok);
                })
                .then(function (e) {
                  return [id, e];
                });
            }),
          )
        : Promise.resolve([]);
      return recif.then(function (R) {
        return ST.leer('acceso.json', DEMO ? null : tok).then(function (prev) {
          return Promise.all([cifra(tok, cf), cifra(tok, ca)]).then(function (c) {
            return ST.escribir(
              'acceso.json',
              JSON.stringify({ v: 1, familias: c[0], admin: c[1] }, null, 1),
              prev.sha,
              DEMO ? null : tok,
              'Claves',
            )
              .then(function (w) {
                if (w.choque) throw new Error('Conflicto');
                S.token = tok;
                guardarDatos();
                S.error = '';
                var ok = R.filter(Boolean);
                if (nuevo && ok.length)
                  return cambia(function (d) {
                    d.fichas = d.fichas || {};
                    ok.forEach(function (r) {
                      d.fichas[r[0]] = r[1];
                    });
                  });
              })
              .then(function () {
                alerta('Claves guardadas. Da la nueva clave a las familias.');
              });
          });
        });
      });
    })
    .catch(function () {
      alerta('No se ha podido guardar.');
    });
}

document.addEventListener('touchstart', function () {}, { passive: true }); // para que :active funcione en iPhone

/* ---------- arranque ---------- */

const { FICHAS, sincronizaFichas, miembros, edad, cifraFicha, FCACHE, descifraFicha } = crearFichas(
  {
    personal: INDIVIDUAL && !ADMIN,
    obtenerLlave: INDIVIDUAL && ADMIN ? llaveFicha : null,
    S,
    editando,
    pinta,
  },
);
const {
  standalone,
  bannerAvisos,
  cumplesHecho,
  asegurarCumples,
  bloqueAvisos,
  activarAvisos,
  desactivarAvisos,
  esIOS,
} = crearAvisos({
  S,
  guardando: () => pendientes > 0,
  FICHAS,
  cambia,
  DEV,
  alerta,
  estado,
  pinta,
});
const {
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
} = crearColegio({
  S,
  miembros: (id) => S.data?.fichas?.[id]?.m || S.data?.cuadrante?.[id] || miembros(id),
  famNombre,
  DEV,
  FICHAS,
  cambia,
  alerta,
  pinta,
  cerrarDet,
  edad,
});
const {
  fechasTurno,
  vOracion,
  vCharlas,
  charlasProx,
  pendientesCharlas,
  GRUPO,
  textoCharla,
  errorCharla,
  formCharla,
  formTurnoOr,
  tarjetaCharla,
  turnosVivos,
  tarjetaTurnoOr,
  leeCharla,
  hmMin,
} = crearActividades({
  S,
  DEV,
  esNuevo,
  famNombre,
  porId,
  tarjetaAviso,
  diaDe,
});
const { vPlanes, vAgenda, proximos, eventosAgenda, filaAgenda, tarjetaPlan, totalPlan } =
  crearAgenda({
    S,
    famNombre,
    esNuevo,
    botonesEv,
    coleOn,
    segPlanes,
    vColegio,
    porId,
    fechasTurno,
    miembros: (id) => S.data?.fichas?.[id]?.m || miembros(id),
    GRUPO,
    etiquetaAviso,
    tarjetaAviso,
    tarjetaCharla,
    tarjetaTurnoOr,
    aniversarios,
  });
const {
  leeFicha,
  vFamilia,
  vFamilias,
  vModerar,
  vAjustes,
  enlaceFamilias,
  compartirEnlace,
  hojaQR,
  guardaFicha,
} = crearDirectorio({
  copiasIntegradas: true,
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
});

let restaurando = false;
export const copias = copiasGrupo({
  admin: ADMIN,
  demo: DEMO,
  prefijo: P,
  sesion: () => S,
  leer: (...args) => ST.leer(...args),
  escribir: (...args) => ST.escribir(...args),
  clavePropia: INDIVIDUAL ? claveCopia : null,
  abrirAnterior: INDIVIDUAL ? abrirAnterior : null,
  async listar(token) {
    if (INDIVIDUAL) return pedir('copias');
    const r = await gh('/contents/copias', {}, token);
    if (r.status === 404) return [];
    if (!r.ok) throw Error();
    return r.json();
  },
  cifra,
  descifra,
  comprobarFicha: descifraFicha,
  ocupado: () => pendientes || S.cargando || document.querySelector('main form[data-pendiente]'),
  bloquear(activo) {
    restaurando = activo;
    revision++;
    pendientes += activo ? 1 : -1;
    estado(activo ? 'guardando' : '');
  },
  aplicar(datos, sha) {
    S.data = datos;
    S.sha = sha;
    S.etag = null;
    S.error = '';
    guardarDatos();
    pinta();
  },
});

export async function iniciar(render) {
  publicar = render;
  if (DEMO) {
    // En GitHub Pages la demo ya existe en la raíz del proyecto. Se carga
    // solo al entrar en ?demo y no se incluye en el paquete de las familias.
    const rutaDemo = new URL('../demostracion.js', document.baseURI).href;
    const { semillaDemo } = import.meta.env.DEV
      ? await import('../../demostracion.js')
      : await import(/* @vite-ignore */ rutaDemo);
    await semillaDemo(cifraFicha, ymd, parseLocal);
  } else {
    const sesion = soloBiblioteca
      ? await Promise.race([leerSesion(), new Promise(resolve => setTimeout(() => resolve(undefined), 1800))])
      : await leerSesion();
    if (INDIVIDUAL) {
      const tok = sesion?.token?.startsWith('individual:') ? sesion.token.slice(11) : '';
      let caducada = false;
      try {
        caducada = sessionStorage.getItem(P + 'caducada') === '1';
        sessionStorage.removeItem(P + 'caducada');
      } catch {}
      if (!caducada && sesion?.data?.version === 2 && recordar(tok, sesion.data.fin)) {
        recuperandoSesion = true;
        S.token = tok;
      }
      else {
        if (caducada || sesion) S.error = avisoCaducidad;
        if (sesion) {
          const borrado = borrarSesion().catch(() => {});
          if (!soloBiblioteca) await borrado;
        }
        if (!soloBiblioteca) ['fam', 'cache', 'borr', 'vista', 'visto', 'push'].forEach(del);
      }
    } else if (sesion?.token) {
      S.token = sesion.token;
      S.data = sesion.data;
    } else S.fam = null;
  }
  function navegarAviso(hv) {
    if (ADMIN && !TABS.some((t) => t[0] === hv)) hv = 'tablon';
    S.det = null;
    S.form = null;
    S.volverY = null;
    S.vista = 'tablon';
    if (hv === 'colegio') {
      S.vista = 'planes';
      S.plSeg = 'c';
    } else if (hv === 'agenda' && !ADMIN) {
      S.vista = 'tablon';
      S.det = { t: 'agenda', id: '' };
    } else if (hv === 'turnos') {
      S.vista = 'oracion';
      S.oraSeg = 't';
    } else if (
      hv &&
      TABS.some(function (t) {
        return t[0] === hv;
      })
    )
      S.vista = hv;
  }
  if (navegacion && !location.hash && S.token) {
    if (DEMO) {
      try { posicionInicial = JSON.parse(get('vista')); } catch { /* sin posición */ }
    } else posicionInicial = await leerRuta(S.token);
  }
  navegarAviso(location.hash.slice(1));
  if (navegacion && location.hash && !DEMO)
    history.replaceState(null, '', location.pathname + location.search);
  if (!DEMO && navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type !== 'abrir') return;
      if (editando() || pendientes) {
        alerta('Tienes un aviso. Termina de editar para consultarlo.');
        return;
      }
      navegarAviso(new URL(e.data.url, location.href).hash.slice(1));
      pinta();
      window.scrollTo(0, 0);
      cargar();
    });
  }
  window.addEventListener('sinmemoria', () =>
    alerta('Este dispositivo no ha podido guardar la sesión en este navegador.'),
  );
  S.colModo = get('colmodo') || 'todos';
  function sinGlobo() {
    if (desdeTienda) return;
    try {
      if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {});
    } catch (e) {}
  }
  sinGlobo();
  function refrescar() {
    if (document.visibilityState !== 'visible') return;
    if (INDIVIDUAL && S.token && S.data && editando()) {
      pedir('vigente').catch(() => {});
      return;
    }
    cargar();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') sinGlobo();
    refrescar();
  });
  // Iniciar la petición antes de montar la primera vista en React.
  cargar();
  pinta();
  estado('');
  if (desdeTienda) return;
  setInterval(refrescar, 45000);
  (function () {
    var y0 = null,
      dy = 0,
      ind = document.querySelector('.ptr');
    function oculta() {
      ind.classList.remove('on');
      ind.style.transform = '';
    }
    document.addEventListener(
      'touchstart',
      function (e) {
        if (e.touches.length > 1 && y0 != null) oculta();
        y0 =
          window.scrollY <= 0 &&
          !editando() &&
          S.data &&
          !document.querySelector('dialog[open]') &&
          !document.querySelector('.hoja') &&
          e.touches.length === 1
            ? e.touches[0].clientY
            : null;
        dy = 0;
      },
      { passive: true },
    );
    document.addEventListener(
      'touchmove',
      function (e) {
        if (y0 == null) return;
        dy = e.touches[0].clientY - y0;
        if (dy > 12) {
          ind.classList.add('on');
          ind.style.transform = 'translateY(' + Math.min(dy * 0.45, 56) + 'px)';
          ind.textContent = dy > 110 ? 'Suelta para actualizar' : 'Desliza para actualizar';
        } else oculta();
      },
      { passive: true },
    );
    document.addEventListener('touchcancel', function () {
      if (y0 == null) return;
      y0 = null;
      dy = 0;
      oculta();
    });
    document.addEventListener('touchend', function () {
      if (y0 == null) return;
      y0 = null;
      if (dy > 110) {
        ind.textContent = 'Actualizando…';
        S.etag = null;
        Promise.resolve(cargar()).then(function () {
          setTimeout(oculta, 400);
        });
      } else oculta();
    });
  })();
  document.addEventListener('keydown', function (e) {
    if (
      e.key !== 'Enter' ||
      e.target.tagName !== 'INPUT' ||
      /^(checkbox|submit|button)$/.test(e.target.type)
    )
      return;
    var f = e.target.form;
    if (!f) return;
    var L = Array.prototype.filter.call(f.elements, function (el) {
      return (
        (/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.matches('button.lista-campo')) &&
        el.type !== 'hidden' &&
        el.type !== 'checkbox' &&
        el.offsetParent !== null &&
        !el.disabled
      );
    });
    var i = L.indexOf(e.target);
    if (i > -1 && i < L.length - 1) {
      e.preventDefault();
      L[i + 1].focus();
    }
  });
}
