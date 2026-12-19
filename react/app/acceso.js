import { ADMIN, DEMO, descifra, unb64 } from '../../almacen.js';
const url = 'https://familias-el-berrueco.pages.dev/api/grupo';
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
function programarFin() {
  const pendiente = fin * 1000 - Date.now();
  if (pendiente <= 0) return expirar();
  // El navegador admite un máximo de 2^31 - 1 ms por temporizador.
  temporizador = setTimeout(programarFin, Math.min(pendiente, 2147483647));
}
export async function pedir(accion, datos = {}, token = permiso, signal) {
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
    signal: signal ?? AbortSignal.timeout?.(35000),
  });
  if (!r.ok) {
    // El código de estado también importa si la respuesta no trae JSON.
    if (r.status === 401 && token && token === permiso) expirar();
    const j = await r.json().catch(() => null);
    throw Object.assign(Error(j?.error || 'Comprueba la conexión.'), {
      aviso: j?.error,
      status: r.status,
      permiso: r.status === 401,
    });
  }
  const j = await r.json();
  if (token && accion !== 'salir' && token !== permiso) throw Error('Sesión cerrada');
  return j;
}

function comprobarSesion(token) {
  if (!permiso || token !== permiso) throw Error('Sesión cerrada');
  // En segundo plano el móvil puede aplazar el aviso de caducidad.
  if (fin * 1000 <= Date.now()) {
    expirar();
    throw Error('Sesión caducada');
  }
}

// Solo se repite la primera lectura. Las altas, las contraseñas y las escrituras
// nunca pasan por este bucle, aunque se pierda la respuesta del servidor.
export async function abrirGrupo(token, alReintentar) {
  const pausas = [600, 1500];
  for (let intento = 0; ; intento++) {
    comprobarSesion(token);
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 5000 + intento * 2000);
    try {
      const r = await pedir('leer', { etag: null }, token, control.signal);
      comprobarSesion(token);
      // Al arrancar aún no hay datos con los que resolver una respuesta «igual».
      const datos = JSON.parse(r?.txt ?? 'null');
      if (!Array.isArray(datos?.familias)) throw new SyntaxError('Grupo incompleto');
      return { ...r, datos };
    } catch (e) {
      const transitorio = e.status
        ? e.status === 408 || e.status >= 500
        : control.signal.aborted || ['TypeError', 'SyntaxError', 'TimeoutError', 'AbortError'].includes(e.name);
      if (!transitorio || intento >= pausas.length || navigator.onLine === false) throw e;
      comprobarSesion(token);
    } finally {
      clearTimeout(limite);
    }
    alReintentar();
    await new Promise((resolver) => setTimeout(resolver, pausas[intento]));
  }
}

export function recordar(token, hasta) {
  if (!/^[a-f0-9]{64}$/.test(token) || !Number.isSafeInteger(hasta) || hasta <= Date.now() / 1000)
    return false;
  limpiar();
  permiso = token;
  fin = hasta;
  programarFin();
  return true;
}
export async function autenticar(codigo) {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 18000);
  try {
    const r = await pedir('entrar', { codigo }, null, control.signal);
    if (control.signal.aborted) throw control.signal.reason;
    if ((!ADMIN && !r?.familia) || !recordar(r?.sesion, r?.fin))
      throw new SyntaxError('Sesión incompleta');
    return r;
  } catch (e) {
    if (control.signal.aborted)
      throw Object.assign(Error(), { aviso: 'El servidor tarda en responder. Vuelve a pulsar Entrar.' });
    throw e;
  } finally {
    clearTimeout(limite);
  }
}
export function mensajeAcceso(e) {
  if (e?.status === 429) return 'Se han hecho varios intentos. Espera unos minutos antes de volver a entrar.';
  if (e?.status === 401) return 'Revisa la contraseña de ' + (ADMIN ? 'Administración.' : 'tu familia.');
  if (e?.status >= 500) return 'El servicio de Familias no está disponible en este momento. Inténtalo en unos minutos.';
  if (e?.aviso) return e.aviso;
  if (e?.name === 'SyntaxError') return 'La sesión ha llegado incompleta o caducada. Vuelve a pulsar Entrar.';
  if (navigator.onLine === false) return 'Sin conexión. Vuelve a pulsar Entrar cuando tengas internet.';
  return 'No se ha podido conectar. Comprueba tu conexión e inténtalo otra vez.';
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
