import { crearHistorial, diaLocal } from './historial.js';

const ruta = /^datos-(\d{4}-\d\d-\d\d)\.json$/;
function aviso(mensaje) {
  throw Object.assign(new Error(mensaje), { aviso: mensaje });
}

export function validarGrupo(txt) {
  const d = JSON.parse(txt);
  if (
    !Array.isArray(d?.familias) ||
    !d.familias.every((f) => f && typeof f.id === 'string' && typeof f.nombre === 'string') ||
    new Set(d.familias.map((f) => f.id)).size !== d.familias.length
  )
    throw Error('Familias no válidas');
  for (const k of ['tablon', 'planes', 'charlas', 'intenciones', 'turnosOr', 'encuestas']) {
    if (k in d && !Array.isArray(d[k])) throw Error('Lista no válida');
  }
  if (d.fichas && (typeof d.fichas !== 'object' || Array.isArray(d.fichas)))
    throw Error('Fichas no válidas');
  if (['token', 'acceso', 'suscripciones', 'admin'].some((k) => k in d))
    throw Error('Contenido ajeno al grupo');
  return d;
}
function resumen(d) {
  return d.familias.length === 1 ? '1 familia' : d.familias.length + ' familias';
}

export function copiasGrupo({
  admin,
  demo,
  prefijo,
  sesion,
  leer,
  escribir,
  listar,
  cifra,
  descifra,
  comprobarFicha,
  clavePropia = null,
  abrirAnterior = null,
  ocupado,
  aplicar,
  bloquear,
  historial = crearHistorial(prefijo),
}) {
  function permiso() {
    const s = sesion();
    if (!admin || !s.token || !s.data) aviso('Entra en Administración para gestionar las copias.');
    return s.token;
  }
  const clave = async () =>
    clavePropia
      ? 'copiasgrupo2:' + (await clavePropia())
      : 'copiasgrupo1:' + (demo ? 'demo' : 'real') + ':' + permiso();
  async function sellar(txt) {
    validarGrupo(txt);
    const fecha = Date.now();
    const contenido = await cifra(JSON.stringify({ fecha, txt }), await clave());
    return { app: 'familias-grupo', version: clavePropia ? 2 : 1, fecha, contenido };
  }
  async function abrir(copia) {
    if (copia.app !== 'familias-grupo' || ![1, ...(clavePropia ? [2] : [])].includes(copia.version))
      throw Error();
    try {
      const datos = JSON.parse(
        abrirAnterior && copia.version === 1
          ? await abrirAnterior(copia.contenido)
          : await descifra(copia.contenido, await clave()),
      );
      if (copia.fecha !== datos.fecha) throw Error();
      return preparar(datos.txt, datos.fecha);
    } catch {
      aviso('No se pudo abrir la copia protegida. Comprueba el archivo y la clave utilizada.');
    }
  }
  async function guardar(tipo, txt) {
    const copia = await sellar(txt);
    await historial.guardar(tipo, JSON.stringify(copia), '', copia.fecha);
  }
  async function actual() {
    const token = permiso();
    if (ocupado()) aviso('Espera a que se guarden los cambios pendientes.');
    const r = await leer('datos.json', token);
    if (!r.sha || permiso() !== token) throw Error();
    validarGrupo(r.txt);
    return r;
  }
  function preparar(txt, fecha) {
    const d = validarGrupo(txt);
    return { txt, fecha, detalle: resumen(d), base: sesion().sha };
  }
  async function semanales() {
    if (demo) return [];
    const entradas = await listar(permiso());
    return entradas
      .filter((x) => ruta.test(x.name))
      .map(({ name, sha }) => {
        const dia = ruta.exec(name)[1];
        return { id: name, sha, fecha: Date.parse(dia + 'T12:00:00Z'), tipo: 'semanal', dia };
      });
  }
  return {
    async listar() {
      permiso();
      const [locales, remotas] = await Promise.allSettled([historial.listar(), semanales()]);
      const filas = [...(locales.value || []), ...(remotas.value || [])].sort(
        (a, b) => b.fecha - a.fecha,
      );
      const errores = [];
      if (locales.status === 'rejected')
        errores.push('No se pudo leer el historial del dispositivo.');
      if (remotas.status === 'rejected')
        errores.push('No se pudieron consultar las copias semanales. Comprueba la conexión.');
      return { filas, aviso: errores.join(' ') };
    },
    async crear() {
      await guardar('manual', (await actual()).txt);
    },
    async descargar() {
      const datos = await sellar((await actual()).txt);
      return { datos, nombre: 'familias-' + diaLocal(datos.fecha) + '-' + datos.fecha + '.json' };
    },
    async archivo(file) {
      permiso();
      if (!file.size || file.size > 7000000) throw Error();
      return abrir(JSON.parse(await file.text()));
    },
    async preparar(f) {
      const token = permiso();
      if (f.tipo !== 'semanal') return abrir(JSON.parse(await historial.leer(f.id)));
      if (demo || !ruta.test(f.id)) throw Error();
      const entrada = await leer('copias/' + f.id, token);
      if (!entrada.sha || entrada.sha !== f.sha) aviso('La copia ha cambiado. Actualiza la lista.');
      return preparar(entrada.txt, f.fecha);
    },
    async restaurar(copia) {
      const token = permiso();
      const d = validarGrupo(copia.txt);
      const previo = await actual();
      if (ocupado() || !copia.base || previo.sha !== copia.base || sesion().sha !== copia.base)
        aviso(
          'El grupo ha cambiado. Cierra las copias y actualiza los datos antes de volver a intentarlo.',
        );
      bloquear(true);
      try {
        try {
          for (const ficha of Object.values(d.fichas || {})) await comprobarFicha(ficha, token);
        } catch {
          aviso('El permiso actual no permite abrir las fichas de esa copia. No se ha restaurado.');
        }
        await guardar('seguridad', previo.txt);
        if (permiso() !== token || sesion().sha !== previo.sha) throw Error();
        const r = await escribir(
          'datos.json',
          copia.txt,
          previo.sha,
          token,
          'Restaurar una copia del grupo',
        );
        if (r.choque || !r.sha)
          aviso('Otra persona ha hecho cambios. No se ha sustituido el grupo.');
        aplicar(d, r.sha);
      } finally {
        bloquear(false);
      }
    },
  };
}
