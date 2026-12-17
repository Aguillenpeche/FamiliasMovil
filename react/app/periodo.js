// Un solo formulario de «Días sin colegio» por sesión de Administración.
// Solo se recuperan sus tres campos, nunca los demás formularios de Ajustes.
export function crearEdicionPeriodo(recordar) {
  let borrador = null;
  let guardando = false;
  let montado = null;

  function leer(form) {
    const { d, h, t } = form.elements;
    const campos = { d: d.value, h: h.value, t: t.value };
    borrador = campos.d || campos.h || campos.t ? campos : null;
    if (borrador) form.dataset.pendiente = '1';
    else delete form.dataset.pendiente;
    recordar();
  }

  function boton() {
    if (montado) montado.querySelector('[type=submit]').disabled = guardando;
  }
  function montar(form) {
    // No escribir sobre el control activo. Incluso una fecha a medio teclear
    // (todavía sin value) y el cursor del motivo deben seguir en su sitio.
    if (montado === form) return;
    montado = form;
    if (!form) return;
    if (borrador) {
      for (const k of ['d', 'h', 't']) form.elements[k].value = borrador[k];
      form.dataset.pendiente = '1';
    }
    boton();
  }

  async function guardar(form, enviar) {
    if (guardando) return false;
    leer(form);
    const enviado = borrador;
    if (!enviado?.d) return false;
    guardando = true;
    boton();
    try {
      const ok = await enviar(enviado);
      // Cada edición crea otro objeto. Una respuesta anterior nunca borra
      // el periodo siguiente, ni siquiera si se repiten fechas o motivo.
      if (ok && borrador === enviado) {
        borrador = null;
        if (montado) {
          montado.reset();
          delete montado.dataset.pendiente;
        }
        recordar();
      }
      return ok;
    } finally {
      guardando = false;
      boton();
    }
  }

  return {
    leer, montar, guardar,
    borrador: () => borrador,
    recuperar(datos) {
      if (datos && ['d', 'h', 't'].every((k) => typeof datos[k] === 'string'))
        borrador = { d: datos.d, h: datos.h, t: datos.t };
    },
  };
}
