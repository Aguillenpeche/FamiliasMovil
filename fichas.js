import { TE, TD, b64, unb64 } from './almacen.js';

export function crearFichas({ S, editando, pinta, personal = false, obtenerLlave = null }) {
  /* fichas de familia: cifradas con una clave sacada del permiso de GitHub, que solo tienen quienes entran con su clave */
  var FK = { tok: null, k: null },
    FICHAS = {},
    FCACHE = {},
    fichasEnCurso = false;
  function claveFichas(tok) {
    if (obtenerLlave) return obtenerLlave();
    tok = tok || S.token;
    if (FK.tok === tok && FK.k) return FK.k;
    FK.tok = tok;
    FK.k = crypto.subtle
      .importKey('raw', TE.encode('fichas:' + tok), 'PBKDF2', false, [
        'deriveKey',
      ])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          {
            name: 'PBKDF2',
            salt: TE.encode('familias-fichas-v1'),
            iterations: 120000,
            hash: 'SHA-256',
          },
          base,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt'],
        );
      });
    return FK.k;
  }
  function cifraFicha(obj, tok) {
    if (personal) return Promise.resolve({m:obj.m,c:crypto.randomUUID()});
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return claveFichas(tok)
      .then(function (k) {
        return crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: iv },
          k,
          TE.encode(JSON.stringify(obj)),
        );
      })
      .then(function (ct) {
        return { i: b64(iv), c: b64(ct) };
      });
  }
  function descifraFicha(o, tok) {
    if (personal) return Promise.resolve({m:o.m});
    return claveFichas(tok)
      .then(function (k) {
        return crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: unb64(o.i) },
          k,
          unb64(o.c),
        );
      })
      .then(function (pt) {
        return JSON.parse(TD.decode(pt));
      });
  }
  function sincronizaFichas() {
    if (fichasEnCurso || !S.data || !S.token) return;
    var F = S.data.fichas || {},
      ids = Object.keys(F),
      pend = [];
    Object.keys(FICHAS).forEach(function (id) {
      if (!F[id]) {
        delete FICHAS[id];
        delete FCACHE[id];
      }
    });
    ids.forEach(function (id) {
      if (FCACHE[id] !== F[id].c) pend.push(id);
    });
    if (!pend.length) return;
    fichasEnCurso = true;
    Promise.all(
      pend.map(function (id) {
        var c = F[id].c;
        return descifraFicha(F[id])
          .then(function (o) {
            FICHAS[id] = o;
            FCACHE[id] = c;
          })
          .catch(function () {
            FCACHE[id] = c;
            FICHAS[id] = { error: true };
          });
      }),
    ).then(function () {
      fichasEnCurso = false;
      if (!editando()) pinta();
    });
  }
  function edad(nac) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(nac || '');
    if (!m) return null;
    var h = new Date(),
      e = h.getFullYear() - +m[1];
    if (
      h.getMonth() + 1 < +m[2] ||
      (h.getMonth() + 1 === +m[2] && h.getDate() < +m[3])
    )
      e--;
    return e;
  }
  function miembros(id) {
    var f = FICHAS[id];
    return (f && !f.error && f.m) || [];
  }
  return {
    FICHAS,
    sincronizaFichas,
    miembros,
    edad,
    cifraFicha,
    FCACHE,
    descifraFicha,
  };
}
