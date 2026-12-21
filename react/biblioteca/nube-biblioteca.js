// La Biblioteca en Firebase: el catálogo y los archivos viven en Firestore y
// solo los leen las cuentas del grupo (familias y Administración).
import { doc, getDoc, setDoc, writeBatch, Bytes } from 'firebase/firestore/lite';
import { db, cuentaActual } from '../app/nube.js';

const TIPOS = { portada: 'image/jpeg', pdf: 'application/pdf', epub: 'application/epub+zip' };
export const TROZO = 900000;
const ahora = () => Math.floor(Date.now() / 1000);
const azar = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');
const json = (dato, status = 200) => new Response(JSON.stringify(dato), { status, headers: { 'Content-Type': 'application/json' } });

export async function leerCatalogo() {
  const [c, a] = await Promise.all([getDoc(doc(db, 'biblioteca', 'catalogo')), getDoc(doc(db, 'biblioteca', 'ajustes'))]);
  const obras = c.exists() ? JSON.parse(c.data().txt || '[]') : [];
  return { obras, bizum: a.exists() ? a.data().bizum || '' : '', rev: c.exists() ? c.data().rev || 0 : 0 };
}
let cache = null;
export async function leerArchivo(o, parte, signal) {
  const n = o.partes?.[parte] || 0;
  if (!n) throw Error('Sin archivo');
  const trozos = [];
  for (let i = 0; i < n; i++) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const s = await getDoc(doc(db, 'biblioteca', 'archivos', o.id, parte + '-' + i));
    if (!s.exists()) throw Error('Archivo incompleto');
    trozos.push(s.data().b.toUint8Array());
  }
  return new Blob(trozos, { type: TIPOS[parte] });
}

// Misma forma que el servidor anterior para no cambiar la pantalla.
export async function solicitudNube(token, operacion = { accion: 'catalogo' }, signal) {
  const c = await cuentaActual();
  const dentro = c && (c.id === 'A' || c.id.startsWith('F/'));
  if (operacion.accion === 'salir') return json({ ok: true });
  if (!dentro) return json({ error: 'Vuelve a entrar con Familias.' }, 401);
  if (operacion.accion === 'canjear') return json({ token: azar() });
  if (!token) return json({ error: 'Vuelve a entrar con Familias.' }, 401);
  if (operacion.accion === 'catalogo') {
    cache = await leerCatalogo();
    return json({ obras: cache.obras, bizum: cache.bizum, fin: ahora() + 4 * 3600 });
  }
  if (operacion.accion === 'archivo') {
    if (!cache) cache = await leerCatalogo();
    const o = cache.obras.find((x) => x.id === operacion.id);
    const parte = operacion.parte === 'libro' ? 'pdf' : operacion.parte;
    if (!o || !TIPOS[parte]) return json({ error: 'No disponible' }, 404);
    const blob = await leerArchivo(o, parte, signal);
    return new Response(blob, { status: 200, headers: { 'Content-Type': TIPOS[parte] } });
  }
  return json({ error: 'No disponible' }, 400);
}

// ---- Administración ----
export async function guardarCatalogo(obras, rev) {
  await setDoc(doc(db, 'biblioteca', 'catalogo'), { txt: JSON.stringify(obras), rev: rev + 1 });
}
export async function guardarAjustes(ajustes) {
  await setDoc(doc(db, 'biblioteca', 'ajustes'), ajustes, { merge: true });
}
export async function subirArchivo(id, parte, datos, progreso) {
  const bytes = new Uint8Array(datos);
  const n = Math.max(1, Math.ceil(bytes.length / TROZO));
  for (let i = 0; i < n; i += 8) {
    const b = writeBatch(db);
    for (let j = i; j < Math.min(n, i + 8); j++)
      b.set(doc(db, 'biblioteca', 'archivos', id, parte + '-' + j), { b: Bytes.fromUint8Array(bytes.subarray(j * TROZO, (j + 1) * TROZO)) });
    await b.commit();
    progreso?.(Math.min(n, i + 8) / n);
  }
  return n;
}
export async function borrarArchivo(id, parte, n) {
  for (let i = 0; i < n; i += 400) {
    const b = writeBatch(db);
    for (let j = i; j < Math.min(n, i + 400); j++) b.delete(doc(db, 'biblioteca', 'archivos', id, parte + '-' + j));
    await b.commit();
  }
}
