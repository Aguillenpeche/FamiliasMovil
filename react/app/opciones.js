/** @typedef {{ valor: string, texto: string, desactivada?: boolean }} Opcion */

/** @param {string} texto */
export function normalizar(texto) {
  return texto.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').trim();
}

/**
 * El cursor sirve para navegar con el teclado. Filtrar no cambia el valor guardado.
 * @param {Opcion[]} opciones
 * @param {string} consulta
 * @param {string | null} cursor
 */
export function filtrarOpciones(opciones, consulta, cursor) {
  const filtro = normalizar(consulta);
  const numeros = opciones.every((o) => !o.valor || /^\d+$/.test(o.texto));
  const visibles = filtro
    ? opciones.filter(
        (o) => normalizar(o.texto).includes(filtro) || (numeros && o.valor.startsWith(filtro)),
      )
    : opciones;
  const disponibles = visibles.filter((o) => !o.desactivada);
  const activa =
    disponibles.find((o) => o.valor === cursor) ??
    disponibles.find((o) => normalizar(o.texto).startsWith(filtro)) ??
    disponibles[0];
  return { visibles, disponibles, activa, numeros };
}
