// Una única fuente de datos. No hay configuración remota ni un segundo grupo.
export const REPO = 'Aguillenpeche/familias-datos';
export const ADMIN = document.documentElement.dataset.mode === 'admin';
export const DEMO = new URLSearchParams(location.search).has('demo');
export const INDIVIDUAL = !DEMO && document.documentElement.dataset.individual === '1';
const NS = 'familias-movil:1:' + new URL('./', location.href).pathname + ':';
export const P =
  NS + (DEMO ? 'demo:' : 'grupo:') + (ADMIN ? 'admin:' : 'familias:');
export const AVP = {
  vapidPublic:
    'BO76frOiKfijj30rOabX56W3DpH0pPh7UgQrGe2sD8UTKOoLMW2gkzEcd73YVKRWffYOjIvt9WmaRtP3VEueL6E',
  rsaPub:
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA59phtPxWPPO/2GNoF3CZkAOTEMBEW3dg33EW0KFQtVrs8iIvqCEA8yAgCIvYuJfxh2VU4k+CRmfQxs+zUABd3NelHxjbniclT7LN6Qdw64gNQkItFlABUdHWRJjCc9ETdSv2Nvh8mDJNAqj18rcTyWZavq8kakjSNX5omfgP52zVlWbz6FoT2xw0q+xDau/wA5N+uVyCoFpz5yr7b0R74yymTytZkpBs85Lm3suTGZYXOFdoSjBD9rNqNLgMfJsJP+MZILDIOc6sKVkXStipVy1hEoTd/GibUciZzuutEN1U4GLaaJcjHOQKsOucFqo/YDd4e4+io6k4ZLHsgz3J8wIDAQAB',
};
function get(k) {
  try {
    return localStorage.getItem(P + k);
  } catch (e) {
    return null;
  }
}
function set(k, v) {
  try {
    localStorage.setItem(P + k, v);
  } catch (e) {}
}
function del(k) {
  try {
    localStorage.removeItem(P + k);
  } catch (e) {}
}
/* ---------- cifrado (solo para el permiso de GitHub) ---------- */
var TE = new TextEncoder(),
  TD = new TextDecoder();
function b64(buf) {
  var b = new Uint8Array(buf),
    s = '';
  for (var i = 0; i < b.length; i += 0x8000)
    s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) {
  var r = atob(s.replace(/\s/g, '')),
    b = new Uint8Array(r.length);
  for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i);
  return b;
}
function normCode(c) {
  return String(c || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '');
}
function clave(code, salt) {
  return crypto.subtle
    .importKey('raw', TE.encode(normCode(code)), 'PBKDF2', false, ['deriveKey'])
    .then(function (base) {
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );
    });
}
function cifra(texto, code) {
  var salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  return clave(code, salt)
    .then(function (k) {
      return crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        k,
        TE.encode(texto),
      );
    })
    .then(function (ct) {
      return { s: b64(salt), i: b64(iv), c: b64(ct) };
    });
}
function descifra(o, code) {
  return clave(code, unb64(o.s))
    .then(function (k) {
      return crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(o.i) },
        k,
        unb64(o.c),
      );
    })
    .then(function (pt) {
      return TD.decode(pt);
    });
}
function nuevoCodigo(n) {
  var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    r = crypto.getRandomValues(new Uint8Array(n || 8)),
    s = '';
  for (var i = 0; i < r.length; i++) {
    s += A[r[i] % A.length];
    if (i === 3 && r.length === 8) s += '-';
  }
  return s;
}

/* ---------- almacén: GitHub o demostración ---------- */
var API = 'https://api.github.com/repos/';

function gh(path, opt = {}, token) {
  const method = opt.method || 'GET';
  if (DEMO || INDIVIDUAL)
    return Promise.reject(new Error('La demostración solo usa datos locales.'));
  const recurso = /^\/contents\/(acceso|datos|suscripciones)\.json$/.test(path);
  const consulta =
    ADMIN &&
    method === 'GET' &&
    (path === '' || /^\/contents\/copias(\/[\w.-]+\.json)?$/.test(path));
  if (
    (method === 'PUT' && path === '/contents/acceso.json' && !ADMIN) ||
    !(consulta || recurso) ||
    (!token && path !== '/contents/acceso.json') ||
    (method !== 'GET' && (!token || !recurso || method !== 'PUT'))
  ) {
    return Promise.reject(new Error('Operación no disponible'));
  }
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (opt.etag) headers['If-None-Match'] = opt.etag;
  if (opt.body) headers['Content-Type'] = 'application/json';
  const signal =
    typeof AbortSignal !== 'undefined' && AbortSignal.timeout
      ? AbortSignal.timeout(method === 'GET' ? 16000 : 35000)
      : undefined;
  return fetch(API + REPO + path, {
    method,
    headers,
    signal,
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  });
}
var GH = {
  leer: function (nombre, token, etag) {
    return gh('/contents/' + nombre, { etag: etag }, token).then(function (r) {
      if (r.status === 304) return { igual: true };
      if (r.status === 404) return { no: true };
      if (r.status === 401 || r.status === 403) {
        var e = new Error('permiso');
        e.permiso = true;
        throw e;
      }
      if (!r.ok) throw new Error('Servidor ' + r.status);
      var et = r.headers.get('ETag');
      return r.json().then(function (j) {
        return { sha: j.sha, txt: TD.decode(unb64(j.content)), etag: et };
      });
    });
  },
  escribir: function (nombre, txt, sha, token, msg) {
    return gh(
      '/contents/' + nombre,
      {
        method: 'PUT',
        body: {
          message: msg || 'Actualización',
          content: b64(TE.encode(txt)),
          sha: sha || undefined,
        },
      },
      token,
    ).then(function (r) {
      if (r.status === 409 || r.status === 422) return { choque: true };
      if (r.status === 401 || r.status === 403) {
        var e = new Error('permiso');
        e.permiso = true;
        throw e;
      }
      if (!r.ok) throw new Error('Servidor ' + r.status);
      return r.json().then(function (j) {
        return { sha: j.content.sha };
      });
    });
  },
  probar: function (token) {
    return gh('', {}, token).then(function (r) {
      if (!r.ok) return false;
      return r.json().then(function (j) {
        return !!(j.permissions && j.permissions.push);
      });
    });
  },
};
var DM = {
  // demostración: todo en este dispositivo
  k: NS + 'demo:datos',
  db: function () {
    try {
      return JSON.parse(localStorage.getItem(this.k)) || {};
    } catch (e) {
      return {};
    }
  },
  put: function (o) {
    try {
      localStorage.setItem(this.k, JSON.stringify(o));
    } catch (e) {}
  },
  leer: function (nombre) {
    var o = this.db();
    return Promise.resolve(
      o[nombre] ? { sha: 'd' + o[nombre].v, txt: o[nombre].txt } : { no: true },
    );
  },
  escribir: function (nombre, txt) {
    var o = this.db();
    o[nombre] = { txt: txt, v: ((o[nombre] || {}).v || 0) + 1 };
    this.put(o);
    return Promise.resolve({ sha: 'd' + o[nombre].v });
  },
  borrar: function (nombre) {
    var o = this.db();
    delete o[nombre];
    this.put(o);
    return Promise.resolve();
  },
  probar: function () {
    return Promise.resolve(true);
  },
};
var ST = DEMO ? DM : INDIVIDUAL ? {} : GH;

export {
  get,
  set,
  del,
  TE,
  TD,
  b64,
  unb64,
  normCode,
  cifra,
  descifra,
  nuevoCodigo,
  ST,
  gh,
  DM,
};
