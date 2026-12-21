// Familias sobre Firebase (Firestore en Madrid + Authentication), sin servidor propio.
// Atiende las mismas acciones que el servidor anterior para que el resto de la app no cambie.
import { initializeApp, deleteApp } from 'firebase/app';
import {
  initializeAuth, getAuth, indexedDBLocalPersistence, inMemoryPersistence,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, deleteUser,
} from 'firebase/auth';
import {
  getFirestore, doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where,
  runTransaction, writeBatch,
} from 'firebase/firestore/lite';
import { validar, visible, aplicar, publicoDe, exige } from './nube-logica.js';
import { AVP } from '../../almacen.js';

export const configuracion = {
  apiKey: 'AIzaSyCkbp490RM5LcONwe0KBjryqdUTCKgjQUE',
  authDomain: 'familias-el-berrueco.firebaseapp.com',
  projectId: 'familias-el-berrueco',
  storageBucket: 'familias-el-berrueco.firebasestorage.app',
  messagingSenderId: '181367380777',
  appId: '1:181367380777:web:64a692cbc6d33c17b97538',
};
const DOMINIO = '@cuentas.familias-el-berrueco.app';
const app = initializeApp(configuracion);
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
const db = getFirestore(app);
const utf = new TextEncoder();
const ahora = () => Math.floor(Date.now() / 1000);
const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');
const azar = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const ref = (...p) => doc(db, ...p);

// La contraseña identifica la cuenta: el correo interno se deriva de ella.
const normal = (s) => s.toUpperCase().replace(/[\s-]/g, '');
const esCodigo = (s) => /^[A-HJ-NP-Z2-9]{4}(-?[A-HJ-NP-Z2-9]{4}){5}$/i.test(s.trim());
async function correo(clave) {
  const base = await crypto.subtle.importKey('raw', utf.encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: utf.encode('familias-el-berrueco/cuenta'), iterations: 60000, hash: 'SHA-256' },
    base, 160);
  return 'c' + hex(bits) + DOMINIO;
}
const forma = (clave) => (esCodigo(clave) ? normal(clave.trim()) : clave);

export function validarClave(clave) {
  const ocupada = 'Elige otra contraseña más difícil de adivinar.';
  exige(typeof clave === 'string', 400, ocupada);
  exige(Array.from(clave).length >= 15 && Array.from(clave).length <= 128, 400,
    'La contraseña debe tener entre 15 y 128 caracteres.');
  exige(clave === clave.trim() && !/[\u0000-\u001f\u007f]/u.test(clave), 400,
    'Quita los espacios del principio y del final.');
  exige(!/^(.{1,5})\1+$/iu.test(clave) &&
    !/^(?:1234567890?|qwerty|password|contraseña|administrador)[0-9!._ -]*$/iu.test(clave), 400, ocupada);
  return clave;
}
function fallo(e, mensaje) {
  if (e?.status) return e;
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found'))
    return Object.assign(Error(mensaje || 'Revisa la contraseña.'), { status: 401 });
  if (c.includes('email-already-in-use'))
    return Object.assign(Error('Esa contraseña ya está en uso. Elige otra.'), { status: 409, aviso: 'Esa contraseña ya está en uso. Elige otra.' });
  if (c.includes('too-many-requests'))
    return Object.assign(Error(), { status: 429 });
  if (c.includes('permission-denied'))
    return Object.assign(Error('Operación no permitida.'), { status: 403, aviso: 'Operación no permitida.' });
  if (c.includes('network') || c.includes('unavailable'))
    return Object.assign(Error(), { status: 503 });
  return e;
}

// Crea una cuenta sin tocar la sesión abierta en este dispositivo.
async function crearCuenta(clave) {
  const aparte = initializeApp(configuracion, 'alta-' + azar(4));
  try {
    const a = initializeAuth(aparte, { persistence: inMemoryPersistence });
    const r = await createUserWithEmailAndPassword(a, await correo(forma(clave)), forma(clave));
    return { uid: r.user.uid, auth: a, app: aparte };
  } catch (e) {
    await deleteApp(aparte).catch(() => {});
    throw fallo(e);
  }
}
const soltar = (c) => c && deleteApp(c.app).catch(() => {});

let listo = null;
const preparado = () => (listo ??= auth.authStateReady());
let cuentaCache = null;
async function cuenta() {
  await preparado();
  const u = auth.currentUser;
  exige(u, 401);
  if (cuentaCache?.uid === u.uid) return cuentaCache;
  const s = await getDoc(ref('cuentas', u.uid)).catch((e) => { throw fallo(e); });
  exige(s.exists(), 401);
  return (cuentaCache = { uid: u.uid, ...s.data() });
}
async function sesion(admin) {
  const c = await cuenta();
  exige((c.id === 'A') === admin, 401, 'Comprueba tu clave y que estés en la aplicación correcta.');
  return { ...c, admin: c.id === 'A', familia: c.id === 'A' ? null : c.id.slice(2) };
}
const finDe = (admin) => ahora() + (admin ? 3600 : 7 * 86400);

async function grupoActual() {
  const s = await getDoc(ref('grupo', 'datos'));
  exige(s.exists(), 503, 'Pendiente de crear el grupo.');
  const { txt, rev } = s.data();
  return { d: JSON.parse(txt), rev };
}
async function material() {
  const s = await getDoc(ref('config', 'claves'));
  exige(s.exists(), 503);
  return s.data();
}
async function aesClave(b) {
  return crypto.subtle.importKey('raw', Uint8Array.from(atob(b), (x) => x.charCodeAt(0)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function cifraAdmin(k, dato) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { i: b64(iv), c: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, utf.encode(JSON.stringify(dato)))) };
}
async function abreAdmin(k, f) {
  const de = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de(f.i) }, k, de(f.c))));
}
async function contexto(me) {
  const [mia, pub] = await Promise.all([getDoc(ref('fichas', me)), getDocs(collection(db, 'publico'))]);
  const publicos = {};
  pub.forEach((p) => (publicos[p.id] = p.data()));
  const f = mia.exists() ? mia.data() : null;
  return { mia: f?.m ? { m: f.m, c: f.c } : null, publicos, secreto: f?.secreto || null };
}
async function secretoDe(me, ctx) {
  if (ctx.secreto) return ctx.secreto;
  ctx.secreto = azar();
  await setDoc(ref('fichas', me), { secreto: ctx.secreto }, { merge: true });
  return ctx.secreto;
}

// Primer acceso de Administración: la primera contraseña crea el grupo.
async function iniciarGrupo(clave) {
  validarClave(clave);
  let usuario = auth.currentUser, creado = false;
  if (!usuario) {
    usuario = (await createUserWithEmailAndPassword(auth, await correo(clave), clave).catch((e) => { throw fallo(e); })).user;
    creado = true;
  }
  try {
    const b = writeBatch(db);
    b.set(ref('config', 'inicio'), { uid: usuario.uid, fecha: ahora() });
    b.set(ref('cuentas', usuario.uid), { id: 'A', rev: 1, fecha: ahora() });
    b.set(ref('config', 'claves'), { fichas: b64(crypto.getRandomValues(new Uint8Array(32))), copias: azar() });
    b.set(ref('grupo', 'datos'), { txt: JSON.stringify({ v: 1, grupo: 'Grupo de familias', familias: [] }), rev: 1 });
    await b.commit();
  } catch (e) {
    if (creado) await deleteUser(usuario).catch(() => {});
    else await signOut(auth).catch(() => {});
    throw Object.assign(Error('No se ha podido crear el grupo.'), { status: 409, aviso: 'No se ha podido crear el grupo. Comprueba que las reglas están publicadas.' });
  }
}

async function entrar({ codigo, admin }) {
  exige(typeof codigo === 'string' && codigo.length <= 128, 401);
  cuentaCache = null;
  await preparado();
  if (auth.currentUser) await signOut(auth);
  const clave = forma(codigo);
  const mensaje = admin ? 'Revisa la contraseña de Administración.' : 'Revisa la contraseña de tu familia.';
  let dentro = false;
  try {
    await signInWithEmailAndPassword(auth, await correo(clave), clave);
    dentro = true;
  } catch (e) {
    const err = fallo(e, mensaje);
    if (!(admin && err.status === 401)) throw err;
  }
  // Si el grupo aún no existe, la primera contraseña de Administración lo crea.
  if (admin) {
    const s = await getDoc(ref('config', 'inicio')).catch(() => null);
    if (s && !s.exists()) await iniciarGrupo(clave);
    else if (!dentro) throw Object.assign(Error(mensaje), { status: 401 });
  }
  try {
    const u = await sesion(admin);
    return { sesion: azar(), fin: finDe(u.admin), familia: u.familia };
  } catch (e) {
    await signOut(auth).catch(() => {});
    throw Object.assign(Error(mensaje), { status: 401 });
  }
}

async function leer(u, p) {
  const { d, rev } = await grupoActual();
  validar(d);
  if (p.etag && p.etag === String(rev)) return { igual: true };
  let txt;
  if (u.admin) {
    const k = await aesClave((await material()).fichas);
    const fichas = {};
    (await getDocs(collection(db, 'fichas'))).forEach((s) => { if (s.data().m) fichas[s.id] = s.data(); });
    d.fichas = {};
    for (const [id, f] of Object.entries(fichas)) d.fichas[id] = await cifraAdmin(k, { m: f.m });
    txt = JSON.stringify(d);
  } else {
    exige(d.familias.some((f) => f.id === u.familia), 401);
    const ctx = await contexto(u.familia);
    txt = JSON.stringify(await visible(d, u.familia, p.dev, ctx));
  }
  return { sha: String(rev), etag: String(rev), txt, familia: u.familia, fin: finDe(u.admin) };
}

async function guardar(u, p) {
  const datos = JSON.parse(p.txt);
  validar(datos);
  let fichaPropia, fichasAdmin;
  if (u.admin) {
    const k = await aesClave((await material()).fichas);
    fichasAdmin = {};
    for (const [id, f] of Object.entries(datos.fichas || {})) {
      const m = (await abreAdmin(k, f)).m;
      exige(Array.isArray(m));
      fichasAdmin[id] = m;
    }
  }
  const ctx = u.admin ? null : await contexto(u.familia);
  if (ctx) await secretoDe(u.familia, ctx);
  let anterior;
  const r = await runTransaction(db, async (t) => {
    const s = await t.get(ref('grupo', 'datos'));
    const rev = s.data().rev;
    if (String(rev) !== String(p.sha)) return { choque: true };
    const d = JSON.parse(s.data().txt);
    anterior = d;
    let nuevo;
    if (u.admin) {
      nuevo = datos;
      delete nuevo.fichas;
      delete nuevo.cumplesA;
    } else {
      exige(d.familias.some((f) => f.id === u.familia), 401);
      const res = await aplicar(d, datos, u.familia, p.dev, ctx);
      nuevo = res.out;
      fichaPropia = res.ficha;
    }
    t.set(ref('grupo', 'datos'), { txt: JSON.stringify(nuevo), rev: rev + 1 });
    return { sha: String(rev + 1) };
  }).catch((e) => { throw fallo(e); });
  if (r.choque) return r;
  // Las fichas van en documentos aparte: privadas y con su resumen para el grupo.
  const b = writeBatch(db);
  if (u.admin) {
    const actuales = await getDocs(collection(db, 'fichas'));
    actuales.forEach((s) => {
      if (!fichasAdmin[s.id] && s.data().m) {
        b.set(ref('fichas', s.id), { m: [], c: azar(8) }, { merge: true });
        b.delete(ref('publico', s.id));
      }
    });
    for (const [id, m] of Object.entries(fichasAdmin)) {
      b.set(ref('fichas', id), { m, c: azar(8) }, { merge: true });
      b.set(ref('publico', id), publicoDe(m));
    }
    // Las familias retiradas pierden el acceso.
    const quedan = new Set(JSON.parse(p.txt).familias.map((f) => f.id));
    for (const f of anterior.familias)
      if (!quedan.has(f.id))
        (await getDocs(query(collection(db, 'cuentas'), where('id', '==', 'F/' + f.id)))).forEach((c) => b.delete(c.ref));
  } else if (fichaPropia !== undefined) {
    const id = u.familia;
    if (fichaPropia) {
      b.set(ref('fichas', id), { m: fichaPropia.m, c: azar(8) }, { merge: true });
      b.set(ref('publico', id), publicoDe(fichaPropia.m));
    } else {
      b.set(ref('fichas', id), { m: [], c: azar(8) }, { merge: true });
      b.delete(ref('publico', id));
    }
  }
  await b.commit().catch((e) => { throw fallo(e); });
  return r;
}

async function cuentasGrupo() {
  const { d } = await grupoActual();
  const filas = new Map();
  (await getDocs(collection(db, 'cuentas'))).forEach((s) => {
    const c = s.data();
    const prev = filas.get(c.id);
    if (!prev || c.rev > prev.rev) filas.set(c.id, { rev: c.rev, fecha: c.fecha, activa: 1 });
  });
  (await getDocs(collection(db, 'invitaciones'))).forEach((s) => {
    const i = s.data();
    if (i.fin > ahora() && !filas.get(i.id)?.activa) filas.set(i.id, { rev: i.rev, fecha: i.fin - 86400, activa: 0, invitada: i.fin });
  });
  return [
    { id: 'A', nombre: 'Administración' },
    ...d.familias.map((f) => ({ id: 'F/' + f.id, nombre: f.nombre })),
  ].map((c) => ({ ...c, rev: 0, activa: 0, ...filas.get(c.id) }));
}

// Sustituye las cuentas de «id» por una nueva con esa contraseña.
async function ponerClave(id, clave, rev) {
  const nueva = await crearCuenta(clave);
  try {
    const b = writeBatch(db);
    b.set(ref('cuentas', nueva.uid), { id, rev: rev + 1, fecha: ahora() });
    (await getDocs(query(collection(db, 'cuentas'), where('id', '==', id)))).forEach((c) => b.delete(c.ref));
    (await getDocs(query(collection(db, 'invitaciones'), where('id', '==', id)))).forEach((c) => b.delete(c.ref));
    await b.commit();
  } catch (e) {
    await deleteUser(nueva.auth.currentUser).catch(() => {});
    throw fallo(e);
  } finally {
    soltar(nueva);
  }
  return { ok: true, rev: rev + 1 };
}

async function cambiarPropia(u, p) {
  validarClave(p.nueva);
  // Comprueba la contraseña actual sin cerrar la sesión.
  const prueba = initializeApp(configuracion, 'prueba-' + azar(4));
  try {
    const a = initializeAuth(prueba, { persistence: inMemoryPersistence });
    const r = await signInWithEmailAndPassword(a, await correo(forma(p.actual)), forma(p.actual));
    exige(r.user.uid === u.uid, 403, 'Revisa tu contraseña actual.');
  } catch (e) {
    throw e.status ? e : Object.assign(Error('Revisa tu contraseña actual.'), { status: 403, aviso: 'Revisa tu contraseña actual.' });
  } finally {
    deleteApp(prueba).catch(() => {});
  }
  const nueva = await crearCuenta(p.nueva);
  const vieja = auth.currentUser;
  try {
    const b = writeBatch(db);
    b.set(ref('cuentas', nueva.uid), { id: u.id, rev: u.rev + 1, fecha: ahora(), de: u.uid });
    b.delete(ref('cuentas', u.uid));
    await b.commit();
  } catch (e) {
    await deleteUser(nueva.auth.currentUser).catch(() => {});
    soltar(nueva);
    throw fallo(e);
  }
  soltar(nueva);
  await deleteUser(vieja).catch(() => {});
  cuentaCache = null;
  await signInWithEmailAndPassword(auth, await correo(forma(p.nueva)), forma(p.nueva));
  return { ok: true, rev: u.rev + 1 };
}

const CLAVE = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n & 31]).join('').match(/.{4}/g).join('-');

async function admin(op, p) {
  if (op === 'material') {
    const m = await material();
    return { fichas: m.fichas, copias: m.copias };
  }
  if (op === 'cuentas') return { cuentas: await cuentasGrupo() };
  const { d } = await grupoActual();
  const existe = (id) => id !== 'A' && d.familias.some((f) => 'F/' + f.id === id);
  if (op === 'generar') {
    exige(existe(p.id) && Number.isSafeInteger(p.rev));
    const codigo = CLAVE();
    const r = await ponerClave(p.id, codigo, p.rev);
    return { codigo, rev: r.rev };
  }
  if (op === 'revocar') {
    exige(existe(p.id) && Number.isSafeInteger(p.rev));
    const b = writeBatch(db);
    (await getDocs(query(collection(db, 'cuentas'), where('id', '==', p.id)))).forEach((c) => b.delete(c.ref));
    (await getDocs(query(collection(db, 'invitaciones'), where('id', '==', p.id)))).forEach((c) => b.delete(c.ref));
    await b.commit();
    return { codigo: null, rev: p.rev + 1 };
  }
  if (op === 'invitar') {
    exige(existe(p.id) && Number.isSafeInteger(p.rev));
    const invitacion = azar();
    const b = writeBatch(db);
    (await getDocs(query(collection(db, 'invitaciones'), where('id', '==', p.id)))).forEach((c) => b.delete(c.ref));
    const fecha = ahora();
    b.set(ref('invitaciones', invitacion), { id: p.id, rev: p.rev + 1, fin: fecha + 86400 });
    await b.commit();
    return { invitacion, rev: p.rev + 1, fecha, fin: fecha + 86400 };
  }
  if (op === 'copias') return [];
  exige(false, 404, 'Esta opción ya no está disponible.');
}

async function invitacion(op, p) {
  exige(typeof p.invitacion === 'string' && /^[a-f0-9]{64}$/.test(p.invitacion), 410, 'La invitación ha caducado.');
  const s = await getDoc(ref('invitaciones', p.invitacion)).catch(() => null);
  const inv = s?.exists() ? s.data() : null;
  exige(inv && inv.fin > ahora(), 410, 'La invitación ha caducado. Pide otro enlace.');
  if (op === 'ver-invitacion') return { ok: true };
  validarClave(p.nueva);
  if (op === 'disponible') return { disponible: true };
  const nueva = await crearCuenta(p.nueva);
  try {
    const db2 = getFirestore(nueva.app);
    const b = writeBatch(db2);
    b.set(doc(db2, 'cuentas', nueva.uid), { id: inv.id, rev: inv.rev, fecha: ahora(), inv: p.invitacion });
    b.delete(doc(db2, 'invitaciones', p.invitacion));
    await b.commit();
  } catch (e) {
    await deleteUser(nueva.auth.currentUser).catch(() => {});
    throw fallo(e);
  } finally {
    soltar(nueva);
  }
  return { ok: true };
}

// Avisos: la suscripción del móvil se guarda cifrada con la clave pública del grupo.
// Solo el proceso de avisos de GitHub, que tiene la clave privada, puede abrirla.
async function sobreAviso(obj) {
  const pub = await crypto.subtle.importKey('spki', Uint8Array.from(atob(AVP.rsaPub), (x) => x.charCodeAt(0)),
    { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {
    i: b64(iv),
    c: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, utf.encode(JSON.stringify(obj)))),
    k: b64(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', k))),
  };
}
async function aviso(u, p) {
  exige(typeof p.dev === 'string' && /^[a-z0-9_-]{1,80}$/i.test(p.dev));
  const clave = hex(await crypto.subtle.digest('SHA-256', utf.encode(u.id + '/' + p.dev))).slice(0, 40);
  if (!p.sub) {
    await deleteDoc(ref('avisos', clave)).catch(() => {});
    return { ok: true };
  }
  const sub = p.sub;
  exige(typeof sub?.endpoint === 'string' && sub.endpoint.startsWith('https://') && sub.keys?.auth && sub.keys?.p256dh);
  const sobre = await sobreAviso({
    dev: p.dev, fam: u.familia, admin: u.admin,
    sub: { endpoint: sub.endpoint, keys: { auth: sub.keys.auth, p256dh: sub.keys.p256dh }, expirationTime: null },
    t: Date.now(),
  });
  await setDoc(ref('avisos', clave), { uid: u.uid, sobre: JSON.stringify(sobre), t: ahora() });
  return { ok: true };
}

// Para la Biblioteca: misma sesión de Firebase que Familias.
export { auth, db, correo, forma };
export async function cuentaActual() {
  try { return await cuenta(); } catch { return null; }
}
export async function entrarAdministracion(codigo) {
  return pedirNube('entrar', { codigo, admin: true });
}
export async function salirNube() {
  cuentaCache = null;
  await signOut(auth).catch(() => {});
}

export async function pedirNube(accion, datos = {}) {
  try {
    if (accion === 'entrar') return await entrar(datos);
    if (['ver-invitacion', 'disponible', 'aceptar'].includes(accion) && datos.invitacion)
      return await invitacion(accion, datos);
    if (accion === 'salir') {
      cuentaCache = null;
      await signOut(auth).catch(() => {});
      return { ok: true };
    }
    const u = await sesion(!!datos.admin);
    if (accion === 'vigente') return { fin: finDe(u.admin) };
    if (accion === 'leer') return await leer(u, datos);
    if (accion === 'guardar') return await guardar(u, datos);
    if (accion === 'aviso') return await aviso(u, datos);
    if (accion === 'disponible') return { disponible: !!validarClave(datos.nueva) };
    if (accion === 'contrasena') {
      if (u.admin && datos.id && datos.id !== 'A') {
        validarClave(datos.nueva);
        return await ponerClave(datos.id, datos.nueva, datos.rev);
      }
      return await cambiarPropia(u, datos);
    }
    if (accion === 'tienda') {
      // Pase de un solo uso para la Biblioteca: caduca en 90 segundos y solo
      // sirve con el secreto de la pestaña que lo pidió («reto»).
      exige(!u.admin && /^[a-f0-9]{64}$/.test(datos.reto || ''), 403);
      const pase = azar();
      await setDoc(ref('pases', pase), { id: u.id, uid: u.uid, reto: datos.reto, fin: ahora() + 90 });
      return { pase };
    }
    exige(u.admin, 403);
    return await admin(accion, datos);
  } catch (e) {
    throw fallo(e);
  }
}
