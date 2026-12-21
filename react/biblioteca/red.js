import { solicitudNube } from './nube-biblioteca.js';
export { sesionGuardada } from './nube-biblioteca.js';
// La elección solo dura en esta pestaña. No cambia la conexión de Familias.
const clave = 'biblioteca.eb.1.via';
const directa = 'https://familias-el-berrueco.pages.dev/api/biblioteca';
const alternativa = 'https://familias-acceso-agp.netlify.app/api/biblioteca';
const privada = {mode:'cors', cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'};
export function viaGuardada() {
  try { return sessionStorage.getItem(clave) === 'alternativa'; } catch { return false; }
}
export function guardarVia(activa) {
  try {
    if (activa) sessionStorage.setItem(clave,'alternativa');
    else sessionStorage.removeItem(clave);
  } catch {}
}
export function aplicarVia() {
  const opcion = new URLSearchParams(location.search).get('via');
  if (opcion === 'alternativa' || opcion === 'directa') guardarVia(opcion === 'alternativa');
}

// El plazo incluye la lectura del cuerpo, también si llegan solo las cabeceras.
export async function conPlazo(url, opciones, ms, archivo = false) {
  const control = new AbortController();
  const abortar = () => control.abort();
  const previa = opciones.signal;
  if (previa?.aborted) abortar();
  else previa?.addEventListener('abort', abortar, {once:true});
  let reloj = setTimeout(abortar, ms);
  try {
    const r = await fetch(url, {...privada, ...opciones, signal:control.signal});
    if (r.status === 429) return Response.json({error:'Espera unos minutos antes de volver a intentarlo.'}, {status:429});
    const tipo = (r.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    const fichero = archivo && r.ok;
    if (r.status >= 500 || r.status === 408 ||
        (fichero ? !['image/jpeg','application/pdf','application/epub+zip'].includes(tipo) : tipo !== 'application/json'))
      throw new TypeError('Respuesta no disponible');
    if (fichero) {
      clearTimeout(reloj);
      reloj = setTimeout(abortar, tipo === 'image/jpeg' ? 12000 : 50000);
    }
    const datos = await r.blob();
    if (control.signal.aborted || !datos.size) throw new TypeError('Respuesta interrumpida');
    return new Response(datos, {status:r.status, headers:{'Content-Type':tipo}});
  } finally {
    clearTimeout(reloj);
    previa?.removeEventListener('abort', abortar);
  }
}

// Comprobar ambos servicios a la vez, antes de enviar la contraseña o el pase.
// Sin sesión la respuesta normal es un 401 JSON. Un rechazo no activa un reenvío.
export async function comprobarDirecta(grupo) {
  try {
    await Promise.all([
      conPlazo(directa, {headers:{'X-Biblioteca':'1'}}, 2800),
      conPlazo(grupo, {method:'POST', headers:{'X-Familias':'2','Content-Type':'application/json'},
        body:JSON.stringify({accion:'vigente',admin:false,version:2})}, 2800)
    ]);
    return true;
  } catch { return false; }
}

/**
 * @param {string} token
 * @param {{accion:'catalogo'|'salir'}|{accion:'canjear',pase:string,prueba:string}|{accion:'archivo',id:string,parte:string}} [operacion]
 * @param {AbortSignal} [signal]
 */
export async function solicitud(token, operacion = {accion:'catalogo'}, signal) {
  return solicitudNube(token, operacion, signal);
}
export async function solicitudAnterior(token, operacion = {accion:'catalogo'}, signal) {
  const archivo = operacion.accion === 'archivo';
  const lectura = archivo || operacion.accion === 'catalogo';
  const preferida = viaGuardada();
  async function enviar(enlace) {
    const url = new URL(enlace ? alternativa : directa);
    if (!enlace && archivo) {
      url.searchParams.set('id', operacion.id);
      url.searchParams.set('parte', operacion.parte);
    }
    const post = enlace || !lectura;
    return conPlazo(url.href, {
      method:post ? 'POST' : 'GET', signal, keepalive:operacion.accion === 'salir',
      headers:{'X-Biblioteca':'1',
        ...(token ? enlace ? {Authorization:'Bearer '+token} : {'X-EB-Sesion':token} : {}),
        ...(post ? {'Content-Type':'application/json'} : {})},
      body:post ? JSON.stringify(operacion) : undefined
    }, lectura && !enlace ? 4000 : 11000, archivo);
  }
  try {
    return await enviar(preferida);
  } catch (error) {
    if (signal?.aborted || navigator.onLine === false) throw error;
    if (!lectura) {
      // Un pase es de un solo uso. La siguiente entrada generará otro.
      if (operacion.accion === 'canjear') guardarVia(!preferida);
      throw error;
    }
    const res = await enviar(!preferida);
    if (res.ok && !signal?.aborted) guardarVia(!preferida);
    return res;
  }
}
