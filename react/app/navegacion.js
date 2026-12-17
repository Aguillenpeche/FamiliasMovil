// Cada entrada del navegador solo lleva una marca. La pantalla y su posición
// se recuperan con la sesión, nunca desde los parámetros de un enlace.
const inicio = () => ({ vista: 'tablon', det: null, form: null, y: 0 });
const nueva = (ruta) => ({ ...ruta, marca: crypto.randomUUID() });
const colecciones = {
  aviso: 'tablon', enc: 'encuestas', plan: 'planes', charla: 'charlas', fam: 'familias',
};

// Una convocatoria puede haber desaparecido entre el cierre y la nueva lectura del grupo.
export function vigente(ruta, datos) {
  function existe(tipo, id) {
    return datos[colecciones[tipo]]?.some((x) => x.id === id);
  }
  if (ruta.form && typeof ruta.form !== 'string') return false;
  const d = ruta.det;
  if (d?.t === 'cumples' || d?.t === 'bodas') return true;
  if (d?.t === 'plaza') return !!datos.cole?.on && /^\d{4}-\d\d-\d\d[lr]$/.test(d.id);
  if (d && d.t !== 'agenda' && !existe(d.t, d.id)) return false;
  const [tipo, id] = ruta.form?.split(':') || [];
  return !id || existe(tipo, id);
}

function tomar(s) {
  return {
    vista: s.vista, det: s.det || null, form: s.form || null, volverY: s.volverY,
    plSeg: s.plSeg, oraSeg: s.oraSeg, mes: s.mes, diaSel: s.diaSel,
    colDia: s.colDia, colOff: s.colOff, todosAv: s.todosAv, todasEnc: s.todasEnc,
  };
}

// Las fechas, semanas y el desplazamiento pertenecen a la vista. Cambiar una
// respuesta, sincronizar o volver a pintar el calendario no añade otro paso.
export function mismaVista(a, b) {
  return a.vista === b.vista && a.form === b.form && a.det?.t === b.det?.t &&
    a.det?.id === b.det?.id && a.det?.dia === b.det?.dia &&
    (a.vista !== 'planes' || a.plSeg === b.plSeg) &&
    (a.vista !== 'oracion' || a.oraSeg === b.oraSeg);
}

export function crearNavegacion(s, { secciones, mostrar, guardar }) {
  let pasos = [], indice = -1, restaurando = false, pendiente;
  const actual = () => pasos[indice];
  const dentro = () => indice >= 0 && s.token && s.data;
  const abierta = () => document.querySelector('.pagina-grupo,.hoja,dialog[open]');
  function marcar(metodo, paso) {
    try {
      history.scrollRestoration = 'manual';
      history[metodo]({ pasoFamilias: paso.marca }, '');
    } catch { /* En un navegador sin historial siguen disponibles los botones de la app. */ }
  }
  function aplicar(paso) {
    Object.assign(s, tomar(paso));
  }
  function iniciar(guardado) {
    const lista = Array.isArray(guardado?.pasos) && (guardado.familia ?? null) === (s.fam ?? null)
      ? guardado.pasos.filter((p) => p && secciones.includes(p.vista) && vigente(p, s.data))
      : [];
    pasos = lista.length ? lista : [nueva(inicio())];
    indice = pasos.length - 1;
    if (lista.length) aplicar(actual());
    // Al recargar ya existe la pila. Al arrancar de nuevo desde el icono hay
    // que reconstruirla para que Atrás también funcione en la primera pulsación.
    if (history.state?.pasoFamilias !== actual().marca) {
      pasos.forEach((paso, i) => marcar(i ? 'pushState' : 'replaceState', paso));
    }
    return actual().y;
  }
  function recordar() {
    clearTimeout(pendiente);
    if (!dentro()) return;
    if (!abierta()) actual().y = window.scrollY;
    // Limitar lo que se recupera al abrir desde cero, conservando siempre Inicio.
    const recientes = pasos.slice(Math.max(1, indice - 11), indice + 1);
    guardar({ familia: s.fam, pasos: [pasos[0], ...recientes] });
  }
  function programar() {
    if (!dentro()) return;
    clearTimeout(pendiente);
    pendiente = setTimeout(recordar, 180);
  }
  function registrar(y) {
    if (!dentro()) return;
    const siguiente = tomar(s), anterior = actual();
    if (restaurando || mismaVista(anterior, siguiente)) {
      Object.assign(anterior, siguiente);
      if (!restaurando) programar();
      return;
    }
    anterior.y = y;
    const cerrar = (anterior.form && !siguiente.form) ||
      (anterior.det && anterior.det.t !== siguiente.det?.t && !siguiente.det?.prev);
    if (cerrar && indice > 0 && mismaVista(pasos[indice - 1], siguiente)) {
      // Cancelar, Guardar y Volver consumen el mismo paso que el botón de Android.
      // El evento que genera back() ya encontrará la pantalla correcta.
      indice--;
      pasos.length = indice + 1;
      Object.assign(actual(), siguiente);
      if (history.state?.pasoFamilias === anterior.marca) history.back();
    } else {
      indice++;
      pasos.length = indice;
      pasos.push(nueva({ ...siguiente, y: 0 }));
      marcar('pushState', actual());
    }
    queueMicrotask(recordar);
  }
  function volver(evento) {
    const marca = evento.state?.pasoFamilias;
    if (!dentro() || !marca || marca === actual().marca) return;
    const destino = pasos.findIndex((p) => p.marca === marca);
    if (destino < 0) return;
    if (!abierta()) actual().y = window.scrollY;
    indice = destino;
    const paso = actual();
    if (!vigente(paso, s.data)) Object.assign(paso, inicio());
    restaurando = true;
    try {
      aplicar(paso);
      mostrar();
      window.scrollTo(0, paso.y || 0);
    } finally {
      restaurando = false;
    }
    recordar();
  }
  // Los selectores de React tienen su propio historial. Las ventanas de
  // colegio y del código QR se montan directamente en el cuerpo de la página.
  let hoja, soltar;
  new MutationObserver(() => {
    const visible = document.querySelector('body > .hoja');
    if (visible === hoja) return;
    soltar?.();
    hoja = visible;
    soltar = hoja && alVolverDelPanel(() => visible.click());
  }).observe(document.body, { childList: true });
  window.addEventListener('popstate', volver);
  window.addEventListener('scroll', programar, { passive: true });
  window.addEventListener('pagehide', recordar);
  document.addEventListener('visibilitychange', () => { if (document.hidden) recordar(); });
  return { iniciar, registrar, programar, reiniciar() { indice = -1; pasos = []; clearTimeout(pendiente); } };
}

// Una hoja puede abrirse por encima de otra página (p. ej. desde una lista).
export function alVolverDelPanel(cerrar) {
  const marca = crypto.randomUUID();
  try {
    history.pushState({ panelFamilias: marca }, '');
  } catch {
    return;
  }
  function volver() {
    if (history.state?.panelFamilias !== marca) cerrar();
  }
  window.addEventListener('popstate', volver);
  return () => {
    window.removeEventListener('popstate', volver);
    if (history.state?.panelFamilias === marca) history.back();
  };
}
