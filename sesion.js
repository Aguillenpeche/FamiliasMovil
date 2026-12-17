// Se conserva la última lectura para abrir la app sin red. Ni la clave escrita
// ni el permiso de GitHub se guardan en localStorage. La clave de dispositivo
// no es exportable, pero comparte el límite de confianza del origen web.
import { P, DEMO, TE, TD } from './almacen.js';

let cola = Promise.resolve();
let fallo = false;
function operar(modo, trabajo) {
  return new Promise((resolve, reject) => {
    const apertura = indexedDB.open('familias-movil-v1', 1);
    apertura.onupgradeneeded = () =>
      apertura.result.createObjectStore('sesiones');
    apertura.onerror = apertura.onblocked = () =>
      reject(new Error('Almacenamiento no disponible'));
    apertura.onsuccess = () => {
      const db = apertura.result;
      try {
        const tx = db.transaction('sesiones', modo);
        const peticion = trabajo(tx.objectStore('sesiones'));
        tx.oncomplete = () => resolve(peticion.result);
        tx.onabort = tx.onerror = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
export function leerSesion() {
  return leerCifrado(P, P);
}
// La navegación es independiente de la credencial. Un desplazamiento en otra
// pestaña nunca vuelve a guardar una sesión que ya se ha cerrado.
const RUTA = P + 'ruta';
export function leerRuta(token) {
  return token ? leerCifrado(RUTA, RUTA + ':' + token) : null;
}
export function guardarRuta(token, ruta) {
  if (!DEMO && token) return guardarCifrado(RUTA, RUTA + ':' + token, ruta);
}
async function leerCifrado(clave, contexto) {
  if (DEMO) return null;
  try {
    const registro = await operar('readonly', (s) => s.get(clave));
    if (!registro) return null;
    const { key, iv, contenido } = registro;
    const plano = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: TE.encode(contexto) },
      key,
      contenido,
    );
    return JSON.parse(TD.decode(plano));
  } catch {
    return null;
  }
}
export function guardarSesion(token, data) {
  if (DEMO || !token) return;
  return guardarCifrado(P, P, { token, data });
}
function guardarCifrado(clave, contexto, valor) {
  cola = cola
    .then(async () => {
      const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const contenido = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: TE.encode(contexto) },
        key,
        TE.encode(JSON.stringify(valor)),
      );
      await operar('readwrite', (s) => s.put({ key, iv, contenido }, clave));
    })
    .catch(() => {
      if (clave === RUTA) return;
      if (!fallo) window.dispatchEvent(new Event('sinmemoria'));
      fallo = true;
    });
  return cola;
}
export async function borrarSesion() {
  if (DEMO || !('indexedDB' in window)) return;
  await cola;
  await operar('readwrite', (s) => {
    s.delete(RUTA);
    return s.delete(P);
  });
}
