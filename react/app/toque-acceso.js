// Cada gesto solo puede activar una vez el acceso. El botón conserva el clic
// nativo de ratón, teclado y lector de pantalla, aunque no haya eventos táctiles.
export function escucharToque(boton, enviar) {
  let gesto = null;
  let ultimo = -Infinity;
  function cancelar() { gesto = null; }
  function iniciar(tipo, id, punto) {
    if (boton.disabled) return cancelar();
    const r = boton.getBoundingClientRect();
    gesto = { tipo, id, r, x: punto.clientX, y: punto.clientY, tiempo: performance.now() };
  }
  function dentro(p) {
    if (!gesto || !p) return false;
    const { r, x, y } = gesto;
    // Guardar el área inicial. El teclado puede mover el botón mientras se toca.
    return Math.hypot(p.clientX - x, p.clientY - y) <= 12 &&
      p.clientX >= r.left && p.clientX <= r.right && p.clientY >= r.top && p.clientY <= r.bottom;
  }
  function terminar(e, punto) {
    const valido = !boton.disabled && dentro(punto) && performance.now() - gesto.tiempo < 1000;
    cancelar();
    if (!valido) return;
    if (e.cancelable) e.preventDefault();
    ultimo = performance.now();
    enviar();
  }
  function bajar(e) {
    if (e.pointerType === 'mouse') return;
    if (!e.isPrimary || e.button !== 0) return cancelar();
    iniciar('puntero', e.pointerId, e);
  }
  function mover(e) {
    if (gesto?.tipo === 'puntero' && gesto.id === e.pointerId && !dentro(e)) cancelar();
  }
  function levantar(e) {
    if (gesto?.tipo === 'puntero' && gesto.id === e.pointerId) terminar(e, e);
  }
  function tocar(e) {
    if (e.touches.length !== 1) return cancelar();
    if (gesto?.tipo !== 'puntero') iniciar('toque', e.touches[0].identifier, e.touches[0]);
  }
  function arrastrar(e) {
    if (e.touches.length !== 1 || !dentro(e.touches[0])) cancelar();
  }
  function soltar(e) {
    // Si WebKit solo entrega Touch Events se usa la misma validación.
    if (gesto?.tipo !== 'toque') return;
    const t = e.changedTouches[0];
    if (e.touches.length || t?.identifier !== gesto.id) return cancelar();
    terminar(e, t);
  }
  function clic(e) {
    if (e.detail > 0 && performance.now() - ultimo < 600) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  const eventos = {
    pointerdown: bajar, pointermove: mover, pointercancel: cancelar, pointerup: levantar,
    touchstart: tocar, touchmove: arrastrar, touchcancel: cancelar, touchend: soltar, click: clic,
  };
  for (const [tipo, fn] of Object.entries(eventos))
    boton.addEventListener(tipo, fn, { capture: true, passive: !['touchend', 'click', 'pointerup'].includes(tipo) });
  return () => {
    for (const [tipo, fn] of Object.entries(eventos)) boton.removeEventListener(tipo, fn, { capture: true });
  };
}

// Safari puede comunicar «Ir» como Enter, salto de línea o envío nativo.
// No se incluye la contraseña en ningún evento ni en la URL de la página.
export function conectarEntrada(campo, boton, enviar) {
  const formulario = campo.form;
  function activar(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!boton.disabled) enviar();
  }
  function pulsar(e) {
    if (!e.defaultPrevented) activar(e);
  }
  function tecla(e) {
    if (e.isComposing || e.keyCode === 229 || e.repeat) return;
    if (e.key === 'Enter' || e.key === 'Go' || e.keyCode === 13) activar(e);
  }
  function salto(e) {
    if (!e.isComposing && ['insertLineBreak', 'insertParagraph'].includes(e.inputType)) activar(e);
  }
  const soltar = escucharToque(boton, enviar);
  boton.addEventListener('click', pulsar);
  campo.addEventListener('keydown', tecla);
  campo.addEventListener('beforeinput', salto);
  formulario.addEventListener('submit', activar);
  return () => {
    soltar();
    boton.removeEventListener('click', pulsar);
    campo.removeEventListener('keydown', tecla);
    campo.removeEventListener('beforeinput', salto);
    formulario.removeEventListener('submit', activar);
  };
}
