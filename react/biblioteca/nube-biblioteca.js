// La Biblioteca en Firebase: el catálogo y los archivos viven en Firestore y
// solo los leen las cuentas del grupo. Responde igual que el servidor anterior,
// así la web de las familias y el panel de Administración no cambian.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, createUserWithEmailAndPassword, signOut, deleteUser } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, writeBatch, runTransaction, Bytes } from 'firebase/firestore/lite';
import { db as dbFamilias, cuentaActual, configuracion } from '../app/nube.js';

// En el iPhone cada app instalada tiene su propia sesión. La Biblioteca canjea el
// pase de Familias por una cuenta de lector que solo puede leer la Biblioteca.
const lectorApp = initializeApp(configuracion, 'biblioteca-lector');
const lectorAuth = initializeAuth(lectorApp, { persistence: indexedDBLocalPersistence });
const dbLector = getFirestore(lectorApp);
async function lectorValido() {
  await lectorAuth.authStateReady();
  const u = lectorAuth.currentUser;
  if (!u) return false;
  const s = await getDoc(doc(dbLector, 'lectores', u.uid)).catch(() => null);
  return !!s?.exists();
}
async function hacerseLector(pase, prueba) {
  if (!/^[a-f0-9]{64}$/.test(pase || '') || !/^[a-f0-9]{64}$/.test(prueba || '')) throw problema(401, 'Pase no válido.');
  const reto = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prueba))),
    (n) => n.toString(16).padStart(2, '0')).join('');
  const s = await getDoc(doc(dbLector, 'pases', pase));
  const p = s.exists() ? s.data() : null;
  if (!p || p.reto !== reto || !String(p.id).startsWith('F/') || !(p.fin > ahora())) throw problema(401, 'Pase no válido.');
  if (lectorAuth.currentUser) await salirLector();
  await createUserWithEmailAndPassword(lectorAuth, 'l' + azar().slice(0, 40) + '@lectores.familias-el-berrueco.app', azar());
  await setDoc(doc(dbLector, 'lectores', lectorAuth.currentUser.uid), { pase, de: p.uid, id: p.id });
}
async function salirLector() {
  const u = lectorAuth.currentUser;
  if (!u) return;
  await deleteDoc(doc(dbLector, 'lectores', u.uid)).catch(() => {});
  await deleteUser(u).catch(() => signOut(lectorAuth).catch(() => {}));
}

const formatos = ['PDF', 'EPUB'];
const mime = (t) => (t === 'PDF' ? 'application/pdf' : 'application/epub+zip');
const maxLibro = 16 * 1024 * 1024;
export const TROZO = 900000;
const ahora = () => Math.floor(Date.now() / 1000);
const azar = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');
const json = (dato, status = 200) => new Response(JSON.stringify(dato), { status, headers: { 'Content-Type': 'application/json' } });
const problema = (status, error) => Object.assign(Error(error), { status });
const conflicto = () => problema(409, 'Ha cambiado la biblioteca. Actualiza antes de volver a guardar.');

export function edicionesDe(o) {
  if (o.ediciones) return { ...o.ediciones };
  return o.formato && o.archivo ? { [o.formato]: { archivo: o.archivo, bytes: o.bytes } } : {};
}
const vacio = () => ({ version: 0, obras: [], bizum: { activo: false, numero: '' } });

export async function leerFondo(db) {
  const s = await getDoc(doc(db, 'biblioteca', 'catalogo'));
  if (!s.exists()) return vacio();
  return { ...vacio(), ...JSON.parse(s.data().txt || '{}'), version: s.data().rev || 0 };
}
export const paraFamilias = (c) => ({
  obras: c.obras.filter((o) => o.visible).map((obra) => {
    const { archivo, imagen, visible, ediciones, ...o } = obra;
    const archivos = edicionesDe(obra);
    return { ...o, portada: Boolean(imagen), revision: obra.revision ?? 0,
      formatos: formatos.flatMap((formato) => (archivos[formato] ? [{ formato, bytes: archivos[formato].bytes }] : [])) };
  }),
  bizum: c.bizum.activo ? c.bizum.numero : '',
});

// ---- Archivos troceados: biblioteca/archivos/{clave}/{n}; el trozo 0 guarda cuántos hay ----
async function leerBlob(db, clave, tipo, signal) {
  const primero = await getDoc(doc(db, 'biblioteca', 'archivos', clave, '0'));
  if (!primero.exists()) throw problema(404, 'Archivo no disponible.');
  const n = primero.data().n || 1, trozos = [primero.data().b.toUint8Array()];
  for (let i = 1; i < n; i++) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const s = await getDoc(doc(db, 'biblioteca', 'archivos', clave, String(i)));
    if (!s.exists()) throw problema(404, 'Archivo incompleto.');
    trozos.push(s.data().b.toUint8Array());
  }
  return new Blob(trozos, { type: tipo });
}
async function subirBlob(db, clave, bytes) {
  const n = Math.max(1, Math.ceil(bytes.length / TROZO));
  for (let i = 0; i < n; i += 8) {
    const b = writeBatch(db);
    for (let j = i; j < Math.min(n, i + 8); j++) {
      const dato = { b: Bytes.fromUint8Array(bytes.subarray(j * TROZO, (j + 1) * TROZO)) };
      b.set(doc(db, 'biblioteca', 'archivos', clave, String(j)), j ? dato : { ...dato, n });
    }
    await b.commit();
  }
}
async function borrarBlob(db, clave) {
  try {
    const s = await getDoc(doc(db, 'biblioteca', 'archivos', clave, '0'));
    if (!s.exists()) return;
    const n = s.data().n || 1, b = writeBatch(db);
    for (let j = 0; j < n; j++) b.delete(doc(db, 'biblioteca', 'archivos', clave, String(j)));
    await b.commit();
  } catch { /* un resto huérfano no impide seguir */ }
}

export async function servir(db, c, id, parte, autor = false, signal) {
  const o = c.obras.find((p) => p.id === id && (autor || p.visible));
  const imagen = parte === 'portada';
  const formato = parte === 'libro' ? o?.formato : formatos.find((t) => t.toLowerCase() === parte);
  const clave = imagen ? o?.imagen : o && formato ? edicionesDe(o)[formato]?.archivo : '';
  if (!o || !clave) throw problema(404, 'Recurso no disponible.');
  const blob = await leerBlob(db, clave, imagen ? 'image/jpeg' : mime(formato || ''), signal);
  return new Response(blob, { status: 200, headers: { 'Content-Type': blob.type } });
}

// ---- Familias ----
let cache = null;
export async function solicitudNube(token, operacion = { accion: 'catalogo' }, signal) {
  try {
    if (operacion.accion === 'salir') { cache = null; await salirLector(); return json({ ok: true }); }
    const c = await cuentaActual();
    const socio = !!c && (c.id === 'A' || c.id.startsWith('F/'));
    if (operacion.accion === 'canjear') {
      if (!socio) await hacerseLector(operacion.pase, operacion.prueba);
      return json({ token: azar() });
    }
    const db = socio ? dbFamilias : (await lectorValido()) ? dbLector : null;
    if (!db || !token) return json({ error: 'Vuelve a entrar con Familias.' }, 401);
    if (operacion.accion === 'catalogo') {
      cache = await leerFondo(db);
      return json({ ...paraFamilias(cache), fin: ahora() + 7 * 86400 });
    }
    if (operacion.accion === 'archivo') {
      if (!cache) cache = await leerFondo(db);
      return await servir(db, cache, operacion.id, operacion.parte, false, signal);
    }
    return json({ error: 'No disponible' }, 400);
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    if (/permission/i.test(String(e?.code || e?.message))) return json({ error: 'Vuelve a entrar con Familias.' }, 401);
    return json({ error: e?.status ? e.message : 'No se pudo abrir la biblioteca.' }, e?.status || 503);
  }
}

// ---- Administración (mismo contrato que el servidor anterior) ----
async function documento(f) {
  if (f.size > maxLibro || f.size < 12) throw problema(413, 'El libro debe ocupar como máximo 16 MB.');
  const b = new Uint8Array(await f.arrayBuffer());
  const prefijo = new TextDecoder().decode(b.subarray(0, 512));
  if (prefijo.startsWith('%PDF-') && new TextDecoder().decode(b.slice(-2048)).includes('%%EOF')) return { b, formato: 'PDF' };
  if (b[0] === 80 && b[1] === 75 && b[2] === 3 && b[3] === 4 && prefijo.includes('application/epub+zip')) return { b, formato: 'EPUB' };
  throw problema(400, 'Selecciona un PDF o EPUB válido.');
}
async function cubierta(f) {
  if (f.size > 650000) throw problema(413, 'La portada ocupa demasiado.');
  const b = new Uint8Array(await f.arrayBuffer());
  if (b.length < 100 || b[0] !== 255 || b[1] !== 216 || b.at(-2) !== 255 || b.at(-1) !== 217) throw problema(400, 'La imagen no es válida.');
  return b;
}
function adjuntos(o) {
  const e = edicionesDe(o);
  return new Set([o.imagen, o.archivo, ...formatos.map((t) => e[t]?.archivo)].filter(Boolean));
}
const movil = (v) => v.replace(/[ .()-]/g, '').replace(/^(?:\+34|0034)/, '');
const nuevaClave = () => crypto.randomUUID();

export async function editarFondo(db, form) {
  let op;
  try { op = JSON.parse(String(form.get('datos') || 'null')); } catch { op = null; }
  if (!op || typeof op.accion !== 'string') throw problema(400, 'Revisa los datos de la ficha.');
  const c = await leerFondo(db);
  if (op.accion === 'leer') return c;
  if (op.version !== c.version) throw conflicto();
  const guardar = new Map(), quitar = [];
  if (op.accion === 'eliminar') {
    const obra = c.obras.find((o) => o.id === op.id);
    if (!obra) throw problema(404, 'La ficha ya no está en la biblioteca.');
    const retirar = adjuntos(obra);
    c.obras = c.obras.filter((o) => o.id !== op.id);
    for (const otra of c.obras) for (const k of adjuntos(otra)) retirar.delete(k);
    quitar.push(...retirar);
  } else if (op.accion === 'bizum') {
    const numero = movil(String(op.numero || ''));
    if ((op.activo || numero) && !/^[67]\d{8}$/.test(numero)) throw problema(400, 'Indica un móvil español válido para Bizum.');
    c.bizum = { activo: !!op.activo, numero };
  } else if (op.accion === 'guardar') {
    const f = op.ficha || {};
    if (!/^[a-z0-9-]{1,60}$/.test(f.id || '') || !['libro', 'app'].includes(f.tipo) || !String(f.titulo || '').trim())
      throw problema(400, 'Revisa los datos de la ficha.');
    const ficha = { id: f.id, tipo: f.tipo, titulo: String(f.titulo).trim().slice(0, 120),
      descripcion: String(f.descripcion || '').trim().slice(0, 800), visible: !!f.visible,
      enlace: String(f.enlace || '').trim().slice(0, 600) };
    if (typeof f.tema === 'string') ficha.tema = f.tema.trim().normalize('NFC').replace(/\s+/g, ' ').slice(0, 60);
    const anterior = c.obras.find((o) => o.id === ficha.id);
    if (anterior && anterior.tipo !== ficha.tipo) throw conflicto();
    if (!anterior && c.obras.length >= 300) throw problema(400, 'Se ha alcanzado el límite de fichas.');
    const o = { icono: '', archivo: '', imagen: '', bytes: 0, formato: '', ...anterior, ...ficha };
    const campos = ['libro', 'pdf', 'epub'].filter((k) => form.has(k));
    const foto = form.get('imagen');
    if (o.tipo === 'app') {
      let url = null;
      try { url = new URL(o.enlace); } catch { /* no válida */ }
      if (!url || url.protocol !== 'https:' || url.username || url.password || campos.length)
        throw problema(400, 'Introduce la dirección HTTPS de la aplicación.');
    } else {
      o.enlace = '';
      const ediciones = edicionesDe(o), recibidos = new Set();
      for (const campo of campos) {
        const libro = form.get(campo);
        if (!libro || typeof libro === 'string' || form.getAll(campo).length !== 1) throw problema(400, 'Selecciona un único archivo por formato.');
        const { b, formato } = await documento(libro);
        if (recibidos.has(formato) || (campo !== 'libro' && campo !== formato.toLowerCase()))
          throw problema(400, 'Comprueba que cada archivo corresponde a su formato.');
        recibidos.add(formato);
        if (ediciones[formato]) quitar.push(ediciones[formato].archivo);
        const archivo = nuevaClave();
        ediciones[formato] = { archivo, bytes: b.length };
        guardar.set(archivo, b);
      }
      const principal = ediciones.PDF || ediciones.EPUB;
      if (!principal) throw problema(400, 'Selecciona el libro en PDF o EPUB.');
      o.ediciones = ediciones;
      o.archivo = principal.archivo; o.bytes = principal.bytes; o.formato = ediciones.PDF ? 'PDF' : 'EPUB';
    }
    if (foto && typeof foto !== 'string') {
      const bytes = await cubierta(foto);
      if (o.imagen) quitar.push(o.imagen);
      o.imagen = nuevaClave(); o.revision = c.version + 1; guardar.set(o.imagen, bytes);
    }
    c.obras = anterior ? c.obras.map((p) => (p.id === o.id ? o : p)) : [o, ...c.obras];
  } else throw problema(400, 'Revisa los datos de la ficha.');

  try {
    for (const [clave, b] of guardar) await subirBlob(db, clave, b);
  } catch {
    await Promise.all([...guardar.keys()].map((k) => borrarBlob(db, k)));
    throw problema(503, 'No se pudo guardar el archivo. Vuelve a intentarlo.');
  }
  const txt = JSON.stringify({ obras: c.obras, bizum: c.bizum });
  try {
    await runTransaction(db, async (t) => {
      const r = doc(db, 'biblioteca', 'catalogo'), s = await t.get(r);
      if ((s.exists() ? s.data().rev || 0 : 0) !== c.version) throw conflicto();
      t.set(r, { txt, rev: c.version + 1 });
    });
  } catch (e) {
    await Promise.all([...guardar.keys()].map((k) => borrarBlob(db, k)));
    throw e?.status ? e : problema(503, 'No se pudo guardar la biblioteca. Vuelve a intentarlo.');
  }
  await Promise.all(quitar.map((k) => borrarBlob(db, k)));
  return { ...c, version: c.version + 1 };
}

// El panel llama a «obras(query, body)» como antes: GET para archivos y POST para cambios.
export async function obrasNube(db, query = '', body, signal) {
  try {
    if (body) return json(await editarFondo(db, body));
    const q = new URLSearchParams(query);
    return await servir(db, await leerFondo(db), q.get('id') || '', q.get('parte') || '', true, signal);
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    const permiso = /permission|PERMISSION/.test(String(e?.code || e?.message));
    if (permiso) return json({ error: 'Vuelve a entrar con tu contraseña de Administración.' }, 401);
    return json({ error: e?.status ? e.message : 'No se pudo acceder a la biblioteca.' }, e?.status || 503);
  }
}

// Al volver a abrir la app instalada, la cuenta de lector o la de Familias sigue valiendo.
export async function sesionGuardada() {
  try {
    const c = await cuentaActual();
    if (c && (c.id === 'A' || c.id.startsWith('F/'))) return true;
    return await lectorValido();
  } catch { return false; }
}
