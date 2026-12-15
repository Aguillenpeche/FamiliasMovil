import { IC } from './iconos.js';
import { ADMIN, DEMO, INDIVIDUAL, AVP, get, set, TE, b64, unb64, ST } from './almacen.js';

export function crearAvisos({
  S,
  guardando,
  FICHAS,
  cambia,
  DEV,
  alerta,
  estado,
  pinta,
}) {
  /* ---------- avisos en el móvil (notificaciones) ---------- */
  function perfilAvisos() {
    return INDIVIDUAL ? (ADMIN ? 'v2:admin' : 'v2:familia:' + S.fam) : '1';
  }
  function standalone() {
    return (
      (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
      navigator.standalone === true
    );
  }
  function esIOS() {
    return (
      /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }
  function estadoPush() {
    if (DEMO || !AVP) return 'nodisp';
    if (esIOS() && !standalone()) return 'instalar';
    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    )
      return 'nosoporta';
    if (Notification.permission === 'denied') return 'denegado';
    return get('push') === perfilAvisos() && Notification.permission === 'granted'
      ? 'activo'
      : 'inactivo';
  }
  function b64u(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return unb64(s);
  }
  function cifraSuscripcion(obj) {
    return crypto.subtle
      .importKey(
        'spki',
        unb64(AVP.rsaPub),
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['encrypt'],
      )
      .then(function (pub) {
        return crypto.subtle
          .generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
          .then(function (k) {
            var iv = crypto.getRandomValues(new Uint8Array(12));
            return Promise.all([
              crypto.subtle.encrypt(
                { name: 'AES-GCM', iv: iv },
                k,
                TE.encode(JSON.stringify(obj)),
              ),
              crypto.subtle.exportKey('raw', k).then(function (raw) {
                return crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, raw);
              }),
            ]).then(function (r) {
              return { i: b64(iv), c: b64(r[0]), k: b64(r[1]) };
            });
          });
      });
  }
  function cumplesDe(M) {
    var o = {
        m: (M || [])
          .filter(function (x) {
            return x.n && x.f;
          })
          .map(function (x) {
            return { n: x.n, r: x.r, f: x.f };
          }),
      },
      k = {};
    (M || []).forEach(function (x) {
      if (x.r === 'h' && x.c && x.id && x.n) k[x.id] = x.n;
    });
    if (Object.keys(k).length) o.k = k;
    return o;
  }
  var cumplesHecho = {};
  function asegurarCumples() {
    /* copia de los cumpleaños para las felicitaciones automáticas, cifrada para el programa de GitHub */
    // El servidor ya actualiza la copia de cumpleaños al guardar la ficha de una familia.
    if ((INDIVIDUAL && !ADMIN) || DEMO || !AVP || !S.data || guardando()) return;
    var C = S.data.cumplesA || {},
      faltan = [];
    Object.keys(FICHAS).forEach(function (id) {
      var f = FICHAS[id];
      if (!f || f.error || cumplesHecho[id]) return;
      if (!ADMIN && id !== S.fam) return;
      var huella = JSON.stringify(cumplesDe(f.m));
      if (C[id] && C[id].h === hash32(huella)) return;
      cumplesHecho[id] = 1;
      faltan.push([id, huella]);
    });
    if (!faltan.length) return;
    Promise.all(
      faltan.map(function (x) {
        return cifraSuscripcion(JSON.parse(x[1])).then(function (e) {
          e.h = hash32(x[1]);
          return [x[0], e];
        });
      }),
    )
      .then(function (R) {
        cambia(function (d) {
          d.cumplesA = d.cumplesA || {};
          R.forEach(function (r) {
            if (
              (d.familias || []).some(function (f) {
                return f.id === r[0];
              })
            )
              d.cumplesA[r[0]] = r[1];
          });
        }, 'Cumpleaños');
      })
      .catch(function () {});
  }
  function hash32(t) {
    var h = 2166136261;
    for (var i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }
  function guardaSusc(fn) {
    var intento = 0;
    function paso() {
      intento++;
      return ST.leer('suscripciones.json', DEMO ? null : S.token).then(
        function (r) {
          var o = r.no ? { v: 1, s: {} } : JSON.parse(r.txt);
          o.s = o.s || {};
          fn(o.s);
          return ST.escribir(
            'suscripciones.json',
            JSON.stringify(o, null, 1),
            r.sha,
            DEMO ? null : S.token,
            'Avisos',
          ).then(function (w) {
            if (w && w.choque) {
              if (intento < 4) return paso();
              throw new Error('choque');
            }
          });
        },
      );
    }
    return paso();
  }
  function claveSusc() {
    return DEV + (ADMIN ? 'a' : 'f');
  }
  function activarAvisos() {
    var st = estadoPush();
    if (st === 'instalar') {
      alerta(
        'Primero añade la app a la pantalla de inicio (Compartir › Añadir a pantalla de inicio) y ábrela desde allí.',
      );
      return;
    }
    if (st !== 'inactivo' && st !== 'activo') {
      alerta(
        st === 'denegado'
          ? 'Los avisos están bloqueados. Actívalos en Ajustes del móvil › Notificaciones › Familias.'
          : 'Este móvil no admite avisos.',
      );
      return;
    }
    var permiso = Notification.requestPermission();
    return Promise.resolve(permiso)
      .then(function (pm) {
        if (pm !== 'granted') {
          alerta('Sin permiso no se pueden enviar avisos.');
          throw 0;
        }
        return navigator.serviceWorker.ready;
      })
      .then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s0) {
          return (
            s0 ||
            reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: b64u(AVP.vapidPublic),
            })
          );
        });
      })
      .then(function (sub) {
        if (INDIVIDUAL) return sub.toJSON();
        return cifraSuscripcion({
          dev: DEV,
          fam: ADMIN ? null : S.fam,
          admin: ADMIN,
          sub: sub.toJSON(),
          t: Date.now(),
        });
      })
      .then(function (enc) {
        estado('guardando');
        if (INDIVIDUAL) return ST.avisar(enc);
        return guardaSusc(function (o) {
          o[claveSusc()] = enc;
        });
      })
      .then(function () {
        set('push', perfilAvisos());
        estado('ok');
        pinta();
        alerta('Avisos activados en este móvil.');
      })
      .catch(function (e) {
        if (e !== 0) {
          estado('err');
          alerta('No se han podido activar los avisos. Inténtalo de nuevo.');
        }
      });
  }
  function desactivarAvisos() {
    return navigator.serviceWorker.ready
      .then(function (reg) {
        return reg.pushManager.getSubscription();
      })
      .then(function (s) {
        return s ? s.unsubscribe() : null;
      })
      .then(function () {
        if (INDIVIDUAL) return ST.avisar(null);
        return guardaSusc(function (o) {
          delete o[claveSusc()];
        });
      })
      .then(function () {
        set('push', '');
        pinta();
        alerta('Avisos desactivados en este móvil.');
      })
      .catch(function () {
        alerta('No se ha podido desactivar. Inténtalo de nuevo.');
      });
  }
  function bloqueAvisos() {
    var st = estadoPush();
    if (st === 'nodisp') return '';
    var h = '<h2 class="lh">Avisos en este móvil</h2><div class="card avm">';
    if (st === 'activo')
      h +=
        '<p class="avs on">' +
        IC.campana +
        'Activados</p><p class="hint">Te llegará un aviso cuando haya algo nuevo en el tablón, un plan, una encuesta o una intención.</p><div class="acts"><button data-a="push-off">Desactivar</button></div>';
    else if (st === 'instalar')
      h +=
        '<p class="avs">' +
        IC.campana +
        'Primero, instala la app</p><p class="hint">En el iPhone, los avisos solo funcionan con la app añadida a la pantalla de inicio: en Safari, Compartir › Añadir a pantalla de inicio. Después ábrela desde el icono y vuelve aquí.</p>';
    else if (st === 'denegado')
      h +=
        '<p class="avs">' +
        IC.campana +
        'Bloqueados</p><p class="hint">Para recibirlos, ve a Ajustes del móvil › Notificaciones › Familias y permítelos.</p>';
    else if (st === 'nosoporta')
      h +=
        '<p class="avs">' +
        IC.campana +
        'No disponibles</p><p class="hint">Este móvil o navegador no admite avisos. En iPhone hace falta iOS 16.4 o posterior.</p>';
    else
      h +=
        '<p class="avs">' +
        IC.campana +
        'Desactivados</p><p class="hint">Activa los avisos para enterarte al momento de lo nuevo del grupo.</p><button class="btn" data-a="push-on">Activar avisos</button>';
    return h + '</div>';
  }
  function bannerAvisos() {
    var st = estadoPush();
    if ((st !== 'inactivo' && st !== 'instalar') || get('avbanner') === 'no')
      return '';
    return (
      '<div class="card avb"><span class="avbi">' +
      IC.campana +
      '</span><span class="avbt"><b>¿Quieres enterarte de lo nuevo?</b>' +
      (st === 'instalar'
        ? 'Añade la app a la pantalla de inicio y activa los avisos.'
        : 'Activa los avisos en este móvil.') +
      '</span>' +
      (st === 'inactivo'
        ? '<button class="mini on" data-a="push-on">Activar</button>'
        : '') +
      '<button class="x" data-a="avb-no" aria-label="Cerrar">×</button></div>'
    );
  }
  return {
    standalone,
    bannerAvisos,
    cumplesHecho,
    asegurarCumples,
    bloqueAvisos,
    activarAvisos,
    desactivarAvisos,
    esIOS,
  };
}
