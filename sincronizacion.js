// Toda edición parte de la última versión de GitHub. Ante una escritura
// simultánea se vuelve a aplicar el cambio, nunca el archivo antiguo.
export async function actualizar(almacen, token, edicion, limpiar, mensaje) {
  for (let intento = 0; intento < 4; intento++) {
    const r = await almacen.leer('datos.json', token);
    if (r.no || !r.sha) throw new Error('Grupo no disponible');
    const datos = JSON.parse(r.txt);
    if (!Array.isArray(datos?.familias)) throw new Error('Grupo no reconocido');
    if (edicion(datos) === false)
      return { d: datos, sha: r.sha, cancelado: true };
    limpiar(datos);
    const guardado = await almacen.escribir(
      'datos.json',
      JSON.stringify(datos, null, 1),
      r.sha,
      token,
      mensaje,
    );
    if (!guardado.choque) return { d: datos, sha: guardado.sha };
  }
  throw new Error('Conflicto al guardar');
}
