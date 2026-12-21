// Conexión del panel de Administración de la Biblioteca con Firebase.
// Usa una sesión propia para no cerrar la de Familias en el mismo móvil.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore/lite';
import { configuracion, correo, forma } from '../app/nube.js';
import { obrasNube } from './nube-biblioteca.js';

const app = initializeApp(configuracion, 'biblioteca-admin');
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
const db = getFirestore(app);

async function esAdmin(u) {
  if (!u) return false;
  const s = await getDoc(doc(db, 'cuentas', u.uid)).catch(() => null);
  return !!s?.exists() && s.data().id === 'A';
}
export async function abrirNube(codigo) {
  if (typeof codigo !== 'string' || !codigo.trim() || codigo.length > 128) throw Error('Revisa la contraseña de Administración.');
  const clave = forma(codigo);
  try {
    await signInWithEmailAndPassword(auth, await correo(clave), clave);
  } catch (e) {
    if (/network/i.test(String(e?.code))) throw Error('No hay conexión. Inténtalo de nuevo.');
    if (/too-many/i.test(String(e?.code))) throw Error('Espera cinco minutos antes de volver a intentarlo.');
    throw Error('Revisa la contraseña de Administración.');
  }
  if (!(await esAdmin(auth.currentUser))) {
    await signOut(auth).catch(() => {});
    throw Error('Revisa la contraseña de Administración.');
  }
}
export async function sesionNube() {
  await auth.authStateReady();
  return esAdmin(auth.currentUser);
}
export async function salirNube() { await signOut(auth).catch(() => {}); }
export const obrasPanel = (query, body, signal) => obrasNube(db, query, body, signal);
