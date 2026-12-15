import { ADMIN, DEMO, descifra, unb64 } from '../../almacen.js';
const url = 'https://familias-gestion-accesos-v8g2.gracefulbookmark2.chatgpt.site/api/grupo';
let permiso = null;
let dev = '';
let fin = 0,
  temporizador;
let material = null;
let invalidar = () => {};
export function prepararAcceso(dispositivo, salir) {
  dev = dispositivo;
  invalidar = salir;
}
function limpiar() {
  clearTimeout(temporizador);
  material = null;
  permiso = null;
  fin = 0;
}
function expirar() {
  if (!permiso) return;
  limpiar();
  invalidar();
}
export async function pedir(accion, datos = {}, token = permiso) {
  const alta = !ADMIN && !token && !!datos.invitacion &&
    ['ver-invitacion', 'disponible', 'aceptar'].includes(accion);
  if (DEMO || (!token && accion !== 'entrar' && !alta)) throw Error();
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Familias': '2',
      ...(token ? { 'X-Sesion': token } : {}),
    },
    body: JSON.stringify({ ...datos, accion, admin: ADMIN, dev }),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(35000) : undefined,
  });
  const j = await r.json();
  if (!r.ok) {
    if (r.status === 401 && token && token === permiso) expirar();
    throw Object.assign(Error(j.error || 'Comprueba la conexión.'), {
      aviso: j.error,
      permiso: r.status === 401,
    });
  }
  if (token && accion !== 'salir' && token !== permiso) throw Error('Sesión cerrada');
  return j;
}
export function recordar(token, hasta) {
  if (!/^[a-f0-9]{64}$/.test(token) || !Number.isSafeInteger(hasta) || hasta <= Date.now() / 1000)
    return false;
  limpiar();
  permiso = token;
  fin = hasta;
  temporizador = setTimeout(expirar, fin * 1000 - Date.now());
  return true;
}
export async function autenticar(codigo) {
  const r = await pedir('entrar', { codigo }, null);
  if (!recordar(r.sesion, r.fin) || (!ADMIN && !r.familia)) throw Error();
  return r;
}
export const resumenSesion = () => ({ version: 2, fin });
export async function cerrarAcceso() {
  const token = permiso;
  limpiar();
  if (token) await pedir('salir', {}, token).catch(() => {});
}
async function datosAdmin() {
  if (!ADMIN || !permiso) throw Error();
  return (material ??= await pedir('material'));
}
export async function llaveFicha() {
  return crypto.subtle.importKey('raw', unb64((await datosAdmin()).fichas), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ]);
}
export async function claveCopia() {
  return (await datosAdmin()).copias;
}
function claveHistorica() {
  return new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'acceso-historico';
    const f = document.createElement('form'),
      label = document.createElement('label'),
      campo = document.createElement('input');
    label.textContent = 'Clave de Administración que usabas al hacer esta copia';
    campo.type = 'password';
    campo.required = true;
    campo.autocomplete = 'off';
    label.append(campo);
    const ok = document.createElement('button'),
      cancelar = document.createElement('button');
    ok.className = 'btn';
    ok.textContent = 'Abrir copia';
    cancelar.type = 'button';
    cancelar.textContent = 'Cancelar';
    f.append(label, ok, cancelar);
    dialog.append(f);
    document.body.append(dialog);
    f.onsubmit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      dialog.close('abrir');
    };
    cancelar.onclick = () => dialog.close();
    dialog.onclose = () => {
      const v = campo.value;
      campo.value = '';
      dialog.remove();
      if (dialog.returnValue === 'abrir') resolve(v);
      else reject(Error());
    };
    dialog.showModal();
    campo.focus();
  });
}
export async function abrirAnterior(contenido) {
  const { sobre } = await pedir('anterior');
  const anterior = await descifra(sobre, await claveHistorica());
  return descifra(contenido, 'copiasgrupo1:real:' + anterior);
}
export const servidor = {
  leer(nombre, token, etag) {
    if (nombre === 'datos.json') return pedir('leer', { etag }, token);
    if (ADMIN && /^copias\/datos-\d{4}-\d\d-\d\d\.json$/.test(nombre))
      return pedir('semanal', { nombre }, token);
    throw Error('Lectura no permitida');
  },
  escribir(nombre, txt, sha, token) {
    if (nombre !== 'datos.json' || !sha) throw Error('Cambio no permitido');
    return pedir('guardar', { txt, sha }, token);
  },
  avisar(sub) {
    return pedir('aviso', { sub });
  },
};
